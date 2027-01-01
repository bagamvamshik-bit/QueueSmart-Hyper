
const m = require('mongoose');

// User Model
const User = m.model(
  'User',
  new m.Schema(
    {
      name: {
        type: String,
        required: true
      },

      email: {
        type: String,
        unique: true,
        required: true
      },

      hash: {
        type: String,
        required: true
      },

      role: {
        type: String,
        enum: ['customer', 'employee', 'admin'],
        required: true
      },

      // Employee approval status
      approvalStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'approved'
      },

      // Employee registration request date
      requestedAt: {
        type: Date,
        default: null
      },

      // Admin who reviewed the request
      reviewedBy: {
        type: m.Schema.Types.ObjectId,
        ref: 'User',
        default: null
      },

      // Approval or rejection date
      reviewedAt: {
        type: Date,
        default: null
      },

      // Optional rejection reason
      rejectionReason: {
        type: String,
        default: ''
      }
    },
    {
      timestamps: true
    }
  )
);


// Service Model
const Service = m.model(
  'Service',
  new m.Schema({
    name: {
      type: String,
      unique: true,
      required: true
    },

    enabled: {
      type: Boolean,
      default: true
    }
  })
);


// Ticket Model
const Ticket = m.model(
  'Ticket',
  new m.Schema(
    {
      number: {
        type: Number,
        unique: true,
        required: true
      },

      owner: {
        type: m.Schema.Types.ObjectId,
        ref: 'User',
        required: true
      },

      service: {
        type: String,
        required: true
      },

      status: {
        type: String,
        enum: [
          'waiting',
          'serving',
          'completed',
          'skipped',
          'cancelled'
        ],
        default: 'waiting'
      },

      counter: Number,

      startedAt: Date,

      endedAt: Date
    },
    {
      timestamps: true
    }
  )
);


// Counter Model
const Counter = m.model(
  'Counter',
  new m.Schema({
    _id: Number,

    sequence: {
      type: Number,
      default: 0
    },

    busy: {
      type: Boolean,
      default: false
    }
  })
);

// Export all models
module.exports = {
  User,
  Service,
  Ticket,
  Counter
};
