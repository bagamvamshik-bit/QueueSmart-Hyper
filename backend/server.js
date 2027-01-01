
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const http = require('http');
const crypto = require('crypto');

const { Server } = require('socket.io');
const { User, Service, Ticket, Counter } = require('./models');
const {
  estimate,
  averageCompletionMinutes,
  fifoWaitingTickets
} = require('./queue');

// Application configuration

const app = express();
const server = http.createServer(app);

const origin =
  process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const io = new Server(server, {
  cors: { origin }
});

app.use(cors({ origin }));
app.use(express.json({ limit: '16kb' }));

// Helper functions

const wrap = f => (q, s, n) =>
  Promise.resolve(f(q, s, n)).catch(n);

const fail = (s, code, message) =>
  s.status(code).json({ message });

const change = () => io.emit('queue:changed');

const employeeChange = () =>
  io.to('admins').emit('employees:changed');

// Login attempt limiting

const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;

const pruneLoginAttempts = () => {
  const now = Date.now();

  for (const [key, record] of loginAttempts) {
    if (record.resetAt <= now) {
      loginAttempts.delete(key);
    }
  }
};

const loginRateLimit = (q, s, next) => {
  pruneLoginAttempts();

  const email =
    typeof q.body?.email === 'string'
      ? q.body.email.trim().toLowerCase()
      : '';

  const key = `${q.ip}:${email}`;
  const now = Date.now();
  const record = loginAttempts.get(key);

  if (!record || record.resetAt <= now) {
    loginAttempts.set(key, {
      count: 0,
      resetAt: now + LOGIN_WINDOW_MS
    });
  } else if (record.count >= LOGIN_MAX_ATTEMPTS) {
    return fail(s, 429, 'Too many login attempts');
  }

  next();
};

setInterval(pruneLoginAttempts, 60 * 1000).unref();

// Authentication middleware

const auth = (...roles) => wrap(async (q, s, n) => {

  let claims;

  try {
    const token =
      (q.headers.authorization || '').split(' ')[1];

    claims = jwt.verify(token, process.env.JWT_SECRET);

  } catch {
    return fail(s, 401, 'Sign in required');
  }

  const user = await User.findById(claims.id);

  if (!user) {
    return fail(s, 401, 'Sign in required');
  }

  if (
    user.role === 'employee' &&
    user.approvalStatus !== 'approved'
  ) {
    return fail(s, 403, 'Employee approval required');
  }

  if (roles.length && !roles.includes(user.role)) {
    return fail(s, 403, 'Access denied');
  }

  q.user = {
    id: String(user._id),
    role: user.role
  };

  n();
});

// Socket.IO authentication

io.use(async (socket, next) => {

  const token = socket.handshake.auth?.token;

  if (!token) {
    return next();
  }

  try {

    const claims = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(claims.id);

    if (
      !user ||
      (
        user.role === 'employee' &&
        user.approvalStatus !== 'approved'
      )
    ) {
      return next(new Error('Access denied'));
    }

    socket.data.role = user.role;
    socket.data.expiresAt = claims.exp * 1000;

    next();

  } catch {
    next(new Error('Invalid session'));
  }
});

// Admin notification room

io.on('connection', socket => {

  if (socket.data.role === 'admin') {
    socket.join('admins');
  }

  if (socket.data.expiresAt) {

    const timer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, socket.data.expiresAt - Date.now())
    );

    socket.on('disconnect', () => {
      clearTimeout(timer);
    });
  }
});

// Generate JWT token

const sign = u => ({
  token: jwt.sign(
    {
      id: String(u._id),
      role: u.role
    },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  ),

  name: u.name,
  role: u.role
});

// Create user

async function createUser(
  body,
  role,
  approvalStatus = 'approved'
) {

  const { name, email, password } = body;

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 80 ||
    typeof email !== 'string' ||
    !/^\S+@\S+\.\S+$/.test(email.trim()) ||
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    const e = Error(
      'Valid name, email and password required'
    );

    e.status = 400;
    throw e;
  }

  const existingUser = await User.findOne({
    email: email.trim().toLowerCase()
  });

  if (existingUser) {
    const e = Error('Email already registered');
    e.status = 409;
    throw e;
  }

  return User.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    hash: await bcrypt.hash(password, 10),
    role,
    approvalStatus,
    requestedAt:
      approvalStatus === 'pending'
        ? new Date()
        : null
  });
}

// Employee invitation verification

function validEmployeeInvite(code) {

  const expected = process.env.EMPLOYEE_INVITE_CODE;

  if (!expected || typeof code !== 'string') {
    return false;
  }

  const providedBuffer = Buffer.from(code);
  const expectedBuffer = Buffer.from(expected);

  return (
    providedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(
      providedBuffer,
      expectedBuffer
    )
  );
}

// Health check

app.get('/api/health', (q, s) => {

  s.json({
    ok: true,
    message: 'QueueSmart API is running'
  });
});

// =====================================
// CUSTOMER REGISTRATION
// =====================================

app.post('/api/register', wrap(async (q, s) => {

  const { password, confirmPassword } = q.body;

  if (
    confirmPassword !== undefined &&
    password !== confirmPassword
  ) {
    return fail(s, 400, 'Passwords do not match');
  }

  const customer = await createUser(
    q.body,
    'customer',
    'approved'
  );

  s.status(201).json(sign(customer));
}));

// =====================================
// EMPLOYEE REGISTRATION
// =====================================

app.post(
  '/api/register/employee',
  wrap(async (q, s) => {

    const {
      inviteCode,
      password,
      confirmPassword
    } = q.body;

    if (!validEmployeeInvite(inviteCode)) {
      return fail(
        s,
        403,
        'Invalid employee invitation code'
      );
    }

    if (password !== confirmPassword) {
      return fail(s, 400, 'Passwords do not match');
    }

    await createUser(
      q.body,
      'employee',
      'pending'
    );

    // Notify administrator

    employeeChange();

    s.status(201).json({
      role: 'employee',
      approvalStatus: 'pending',
      message:
        'Registration submitted. Please wait for admin approval.'
    });
  })
);

// =====================================
// COMMON LOGIN
// =====================================

app.post('/api/login', loginRateLimit, wrap(async (q, s) => {

  const { email, password, role } = q.body;

  if (
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    return fail(
      s,
      400,
      'Email and password are required'
    );
  }

  const user = await User.findOne({
    email: email.trim().toLowerCase()
  });

  if (!user) {
    const key = `${q.ip}:${email.trim().toLowerCase()}`;
    const record = loginAttempts.get(key);

    if (record) {
      record.count++;
    }

    return fail(s, 401, 'Invalid email or password');
  }

  const passwordMatches =
    await bcrypt.compare(password, user.hash);

  if (!passwordMatches) {
    const key = `${q.ip}:${email.trim().toLowerCase()}`;
    const record = loginAttempts.get(key);

    if (record) {
      record.count++;
    }

    return fail(s, 401, 'Invalid email or password');
  }

  loginAttempts.delete(
    `${q.ip}:${email.trim().toLowerCase()}`
  );

  if (role !== undefined && role !== user.role) {
    return fail(
      s,
      403,
      'Please select the correct login portal'
    );
  }

  // Employee approval verification

  if (user.role === 'employee') {

    if (user.approvalStatus === 'pending') {
      return fail(
        s,
        403,
        'Your registration is pending admin approval'
      );
    }

    if (user.approvalStatus === 'rejected') {
      return fail(
        s,
        403,
        'Your registration was rejected by the administrator'
      );
    }

    if (user.approvalStatus !== 'approved') {
      return fail(
        s,
        403,
        'Employee approval required'
      );
    }
  }

  s.json(sign(user));
}));

// =====================================
// ADMIN CREATE EMPLOYEE
// =====================================

app.post(
  '/api/employees',
  auth('admin'),
  wrap(async (q, s) => {

    const employee = await createUser(
      q.body,
      'employee',
      'approved'
    );

    s.status(201).json({
      id: employee._id,
      name: employee.name,
      email: employee.email
    });
  })
);

// =====================================
// VIEW EMPLOYEE REGISTRATION REQUESTS
// =====================================

app.get(
  '/api/admin/employee-requests',
  auth('admin'),
  wrap(async (q, s) => {

    const requests = await User.find({
      role: 'employee',
      requestedAt: { $ne: null }
    })
      .select(
        'name email approvalStatus requestedAt reviewedAt reviewedBy rejectionReason'
      )
      .sort({ requestedAt: -1 });

    s.json(requests);
  })
);

// =====================================
// APPROVE OR REJECT EMPLOYEE
// =====================================

app.patch(
  '/api/admin/employee-requests/:id',
  auth('admin'),
  wrap(async (q, s) => {

    const {
      approvalStatus,
      rejectionReason = ''
    } = q.body;

    if (
      !mongoose.isValidObjectId(q.params.id) ||
      !['approved', 'rejected'].includes(approvalStatus) ||
      typeof rejectionReason !== 'string' ||
      rejectionReason.length > 500
    ) {
      return fail(s, 400, 'Invalid approval request');
    }

    const employee = await User.findOneAndUpdate(
      {
        _id: q.params.id,
        role: 'employee',
        approvalStatus: 'pending'
      },
      {
        $set: {
          approvalStatus,
          reviewedBy: q.user.id,
          reviewedAt: new Date(),
          rejectionReason:
            approvalStatus === 'rejected'
              ? rejectionReason.trim()
              : ''
        }
      },
      {
        new: true,
        runValidators: true
      }
    ).select(
      'name email approvalStatus requestedAt reviewedAt reviewedBy rejectionReason'
    );

    if (!employee) {
      return fail(
        s,
        409,
        'Pending employee request not found'
      );
    }

    employeeChange();

    s.json(employee);
  })
);

// =====================================
// SERVICE MANAGEMENT
// =====================================

app.get('/api/services', wrap(async (q, s) => {

  const services = await Service.find({
    enabled: true
  }).sort({ name: 1 });

  s.json(services);
}));

app.get(
  '/api/admin/services',
  auth('admin'),
  wrap(async (q, s) => {

    const services = await Service.find()
      .sort({ name: 1 });

    s.json(services);
  })
);

app.post(
  '/api/services',
  auth('admin'),
  wrap(async (q, s) => {

    const { name } = q.body;

    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 60
    ) {
      return fail(s, 400, 'Invalid service name');
    }

    const service = await Service.create({
      name: name.trim()
    });

    change();

    s.status(201).json(service);
  })
);

app.patch(
  '/api/services/:id',
  auth('admin'),
  wrap(async (q, s) => {

    if (
      typeof q.body.enabled !== 'boolean' ||
      !mongoose.isValidObjectId(q.params.id)
    ) {
      return fail(s, 400, 'Invalid service');
    }

    const service = await Service.findByIdAndUpdate(
      q.params.id,
      { enabled: q.body.enabled },
      { new: true }
    );

    if (!service) {
      return fail(s, 404, 'Service not found');
    }

    change();

    s.json(service);
  })
);

// =====================================
// LIVE QUEUE
// =====================================

app.get('/api/queue', auth(), wrap(async (q, s) => {

  const rows = await Ticket.find({
    status: {
      $in: ['waiting', 'serving']
    }
  }).sort({ number: 1 }).lean();

  const waiting = fifoWaitingTickets(rows);

  const active = rows.length - waiting.length;

  const counters = await Counter.countDocuments({
    _id: { $gt: 0 }
  });

  const done = await Ticket.find({
    status: 'completed'
  }).select('startedAt endedAt').lean();

  const avg = averageCompletionMinutes(done);

  const tickets = rows.map(t => ({

    _id: t._id,

    number: t.number,

    service: t.service,

    status: t.status,

    counter: t.counter,

    mine: String(t.owner) === q.user.id,

    position: t.status === 'waiting'
      ? waiting.findIndex(
        w => String(w._id) === String(t._id)
      ) + 1
      : 0,

    eta: t.status === 'waiting'
      ? estimate(
        waiting.findIndex(
          w => String(w._id) === String(t._id)
        ),
        active,
        avg,
        Math.max(1, counters)
      )
      : 0
  }));

  s.json({
    tickets,
    waiting: waiting.length,
    active,
    completed: done.length,
    avg,
    counters
  });
}));

// =====================================
// TOKEN HISTORY
// =====================================

app.get(
  '/api/history',
  auth(),
  wrap(async (q, s) => {

    const filter = q.user.role === 'customer'
      ? { owner: q.user.id }
      : {};

    const history = await Ticket.find(filter)
      .select('-owner')
      .sort({ number: -1 })
      .limit(100);

    s.json(history);
  })
);

// =====================================
// GENERATE CUSTOMER TOKEN
// =====================================

app.post(
  '/api/tickets',
  auth('customer'),
  wrap(async (q, s) => {

    const service = await Service.findOne({
      _id: mongoose.isValidObjectId(q.body.service)
        ? q.body.service
        : null,

      enabled: true
    });

    if (!service) {
      return fail(s, 400, 'Select an active service');
    }

    const activeTicket = await Ticket.findOne({
      owner: q.user.id,
      service: service.name,
      status: { $in: ['waiting', 'serving'] }
    }).select('_id');

    if (activeTicket) {
      return fail(
        s,
        409,
        'An active ticket already exists for this service'
      );
    }

    const seq = await Counter.findOneAndUpdate(
      { _id: 0 },
      { $inc: { sequence: 1 } },
      {
        upsert: true,
        new: true
      }
    );

    const ticket = await Ticket.create({
      number: seq.sequence,
      owner: q.user.id,
      service: service.name
    });

    change();

    s.status(201).json(ticket);
  })
);

// =====================================
// COUNTER MANAGEMENT
// =====================================

app.post(
  '/api/counters',
  auth('admin'),
  wrap(async (q, s) => {

    const id = Number(q.body.id);

    if (
      !Number.isInteger(id) ||
      id < 1 ||
      id > 20
    ) {
      return fail(
        s,
        400,
        'Counter number must be 1-20'
      );
    }

    await Counter.create({ _id: id });

    change();

    s.status(201).json({ id });
  })
);

app.get(
  '/api/counters',
  auth(),
  wrap(async (q, s) => {

    const counters = await Counter.find({
      _id: { $gt: 0 }
    }).sort({ _id: 1 });

    s.json(counters);
  })
);

// =====================================
// CALL NEXT TOKEN - FIFO
// =====================================

app.post(
  '/api/counters/:id/next',
  auth('employee', 'admin'),
  wrap(async (q, s) => {

    const id = Number(q.params.id);

    if (!Number.isInteger(id) || id < 1) {
      return fail(s, 400, 'Invalid counter');
    }

    const lock = await Counter.findOneAndUpdate(
      {
        _id: id,
        busy: false
      },
      {
        $set: { busy: true }
      },
      { new: true }
    );

    if (!lock) {
      return fail(s, 409, 'Counter unavailable');
    }

    try {

      const ticket = await Ticket.findOneAndUpdate(
        { status: 'waiting' },
        {
          $set: {
            status: 'serving',
            counter: id,
            startedAt: new Date()
          }
        },
        {
          sort: { number: 1 },
          new: true
        }
      );

      if (!ticket) {

        await Counter.updateOne(
          { _id: id },
          { $set: { busy: false } }
        );

        return fail(s, 404, 'Queue empty');
      }

      change();

      s.json(ticket);

    } catch (e) {

      await Counter.updateOne(
        { _id: id },
        { $set: { busy: false } }
      );

      throw e;
    }
  })
);

// =====================================
// UPDATE TOKEN STATUS
// =====================================

app.patch(
  '/api/tickets/:id',
  auth('customer', 'employee', 'admin'),
  wrap(async (q, s) => {

    if (!mongoose.isValidObjectId(q.params.id)) {
      return fail(s, 400, 'Invalid ticket');
    }

    const status = q.body.status;

    const customer = q.user.role === 'customer';

    if (
      customer
        ? status !== 'cancelled'
        : !['completed', 'skipped'].includes(status)
    ) {
      return fail(s, 403, 'Invalid action');
    }

    const ticket = await Ticket.findOneAndUpdate(
      {
        _id: q.params.id,

        status: customer ? 'waiting' : 'serving',

        ...(customer
          ? { owner: q.user.id }
          : {})
      },
      {
        $set: {
          status,
          endedAt: new Date()
        }
      },
      { new: true }
    );

    if (!ticket) {
      return fail(s, 409, 'Ticket unavailable');
    }

    if (!customer) {

      await Counter.updateOne(
        { _id: ticket.counter },
        { $set: { busy: false } }
      );
    }

    change();

    s.json(ticket);
  })
);

// =====================================
// ADMIN ANALYTICS
// =====================================

app.get(
  '/api/analytics',
  auth('admin'),
  wrap(async (q, s) => {

    const rows = await Ticket.aggregate([
      {
        $group: {

          _id: '$service',

          total: {
            $sum: 1
          },

          completed: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'completed'] },
                1,
                0
              ]
            }
          }
        }
      },

      {
        $sort: { total: -1 }
      }
    ]);

    s.json(rows);
  })
);

// =====================================
// ERROR HANDLING
// =====================================

app.get('/', (q, s) => {
  s.json({
    application: 'QueueSmart Hyper',
    message: 'QueueSmart Backend API is running successfully',
    status: 'active'
  });
});

app.use((q, s) => {
  fail(s, 404, 'API endpoint not found');
});

app.use((e, q, s, n) => {

  console.error(e.message);

  const status = e.status || (
    e.code === 11000
      ? 409
      : e.name === 'ValidationError' ||
        e instanceof SyntaxError
        ? 400
        : 500
  );

  const message = e.code === 11000
    ? 'Already exists'
    : e.status
      ? e.message
      : 'Request failed';

  fail(s, status, message);
});

// =====================================
// DATABASE AND SERVER STARTUP
// =====================================

async function start() {

  const requiredVariables = [
    'MONGO_URI',
    'JWT_SECRET',
    'ADMIN_EMAIL',
    'ADMIN_PASSWORD',
    'EMPLOYEE_INVITE_CODE'
  ];

  for (const key of requiredVariables) {

    if (!process.env[key]) {
      throw Error('Missing ' + key);
    }
  }

  const jwtSecret = process.env.JWT_SECRET;

  if (
    jwtSecret === 'replace-with-a-long-random-secret' ||
    jwtSecret.trim().length < 32
  ) {
    throw Error('JWT_SECRET must be at least 32 characters');
  }

  const adminPassword = process.env.ADMIN_PASSWORD;

  if (
    adminPassword === 'replace-with-a-strong-password' ||
    adminPassword.length < 8 ||
    Buffer.byteLength(adminPassword, 'utf8') > 72
  ) {
    throw Error(
      'ADMIN_PASSWORD must be 8-72 bytes and not use the example placeholder'
    );
  }

  const employeeInviteCode =
    process.env.EMPLOYEE_INVITE_CODE;

  if (
    employeeInviteCode ===
      'replace-with-a-long-random-invite-code' ||
    employeeInviteCode.trim().length < 16
  ) {
    throw Error(
      'EMPLOYEE_INVITE_CODE must be at least 16 characters'
    );
  }

  await mongoose.connect(process.env.MONGO_URI);

  console.log('MongoDB connected successfully');

  // Preserve existing accounts

  await User.updateMany(
    {
      role: 'employee',
      approvalStatus: { $exists: false }
    },
    {
      $set: { approvalStatus: 'pending' }
    }
  );

  await Promise.all([
    User.init(),
    Service.init(),
    Ticket.init()
  ]);

  // Create administrator automatically

  const email = process.env.ADMIN_EMAIL
    .trim()
    .toLowerCase();

  const existingAdmin = await User.findOne({
    email
  });

  if (!existingAdmin) {

    await createUser(
      {
        name: 'Administrator',
        email,
        password: process.env.ADMIN_PASSWORD
      },
      'admin',
      'approved'
    );

    console.log('Administrator account created');

  } else if (existingAdmin.role !== 'admin') {

    throw Error(
      'Configured admin email belongs to a non-admin account'
    );
  }

  // Optional one-time administrator password reset
  if (process.env.RESET_ADMIN_PASSWORD === 'true') {
    const password = process.env.ADMIN_PASSWORD;
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      throw Error('Admin password must be at least 8 characters and at most 72 bytes');
    }
    await User.updateOne(
      { email, role: 'admin' },
      { $set: { hash: await bcrypt.hash(password, 10) } }
    );
    console.log('Administrator password synchronized');
  }

  // Create default services

  for (const name of [
    'Certificates',
    'Fees',
    'General enquiry'
  ]) {

    await Service.updateOne(
      { name },
      { $setOnInsert: { name } },
      { upsert: true }
    );
  }

  // Create default counters

  for (const id of [1, 2]) {

    await Counter.updateOne(
      { _id: id },
      { $setOnInsert: { busy: false } },
      { upsert: true }
    );
  }

  // Restore counter status

  const counters = await Counter.find({
    _id: { $gt: 0 }
  });

  for (const counter of counters) {

    const busy = !!await Ticket.exists({
      counter: counter._id,
      status: 'serving'
    });

    await Counter.updateOne(
      { _id: counter._id },
      { $set: { busy } }
    );
  }

  const port = process.env.PORT || 5000;

  server.listen(port, () => {

    console.log('QueueSmart API running');

    console.log(
      `Server: http://localhost:${port}`
    );
  });
}

start().catch(e => {

  console.error(e.message);

  process.exit(1);
});
