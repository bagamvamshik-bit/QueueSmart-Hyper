# QueueSmart Hyper

QueueSmart Hyper is a MERN-stack digital queue management application for a campus or institutional service desk. It allows customers to register and generate service tokens, employees to process the FIFO queue, and administrators to manage employees, services, counters, and analytics.

## Live Demo and Project Links

- **Live application:** https://queuesmart-frontend.onrender.com
- **Backend API:** https://queuesmart-hyper-backend.onrender.com
- **Public GitHub repository:** https://github.com/bagamvamshik-bit/QueueSmart-Hyper

The frontend and backend were successfully deployed to Render on 1 January 2027, as reported by the developer. The screenshots below show the deployed application. The repository is public. Live endpoint availability may vary.

## Problem Statement

Manual queues can cause overcrowding, unclear token positions, duplicate records, and inconsistent service tracking. QueueSmart Hyper provides a shared digital queue, live updates, role-based access, and visible waiting estimates to improve the customer and staff experience.

## Objectives

- Replace physical queue registration with customer-generated digital tokens.
- Process waiting tickets in FIFO order by ticket number.
- Provide separate customer, employee, and administrator workflows.
- Synchronize queue changes across connected clients using Socket.IO.
- Maintain token history and service analytics.
- Prevent unauthorized actions and improve authentication configuration validation.

## Features

- Customer registration and login.
- Employee registration with invitation-code verification and administrator approval.
- Administrator-created employee accounts.
- JWT-based REST and Socket.IO authentication.
- Enabled-service browsing and administrator service management.
- Digital token generation and prevention of duplicate active tickets per customer and service.
- Shared FIFO queue ordered by ticket number.
- Counter assignment and counter availability tracking.
- Customer cancellation, employee or administrator completion, and staff skipping.
- Position and estimated waiting-time display.
- Customer-specific token history and administrator-wide history.
- Live queue and employee-request notifications.
- Service-level analytics.
- QR-code generation for the configured frontend URL.

## Technology Stack

| Area              | Technology                                     |
| ----------------- | ---------------------------------------------- |
| Frontend          | React 18, Vite, Socket.IO Client, qrcode.react |
| Backend           | Node.js, Express                               |
| Database          | MongoDB, Mongoose                              |
| Authentication    | JSON Web Tokens, bcryptjs                      |
| Real-time updates | Socket.IO                                      |
| Backend tests     | Node.js `node:test`                            |

## System Architecture

```text
React/Vite Frontend
        |
        | HTTP REST (JSON)
        | Socket.IO
        v
Express API + Socket.IO Server
        |
        v
Mongoose Models
        |
        v
MongoDB
```

The frontend sends authenticated REST requests with a bearer token and maintains a Socket.IO session for live queue and employee-request updates. The backend validates roles, stores password hashes, coordinates counters and tickets, and exposes queue data to the frontend.

## Folder Structure

```text
QueueSmart/
|-- README.md
|-- screenshots/    # Application demonstration images
|-- backend/
|   |-- .env.example
|   |-- models.js
|   |-- queue.js
|   |-- queue.test.js
|   |-- server.js
|   `-- package.json
|-- frontend/
|   |-- .env.example
|   |-- index.html
|   |-- package.json
|   `-- src/
|       |-- Auth.jsx
|       |-- main.jsx
|       `-- style.css
`-- .gitignore
```

## Prerequisites

- Node.js 22.12 or later.
- npm, included with Node.js.
- MongoDB Community Server or MongoDB Atlas.
- Windows Command Prompt.
- Modern browser with JavaScript enabled.

## Installation on Windows CMD

From the project root:

```cmd
cd backend
copy .env.example .env
npm install
```

Set the actual local values in `backend\.env`. Do not copy real credentials into source control.

Open a second terminal for the frontend:

```cmd
cd frontend
copy .env.example .env
npm install
```

## Environment Variables

### Backend

The following placeholders are provided in `backend\.env.example`:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/queuesmart_hyper
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-a-strong-password
EMPLOYEE_INVITE_CODE=replace-with-a-long-random-invite-code
RESET_ADMIN_PASSWORD=false
```

Environment requirements:

| Variable               | Requirement                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `MONGO_URI`            | MongoDB connection string.                                                               |
| `PORT`                 | Backend listening port. Defaults to `5000` when omitted.                                 |
| `CLIENT_ORIGIN`        | Frontend origin allowed by CORS. Defaults to `http://localhost:5173`.                    |
| `JWT_SECRET`           | At least 32 characters and must not be the example placeholder.                          |
| `ADMIN_EMAIL`          | Email address for the seeded or existing administrator.                                  |
| `ADMIN_PASSWORD`       | 8–72 bytes and must not be the example placeholder.                                      |
| `EMPLOYEE_INVITE_CODE` | At least 16 characters and must not be the example placeholder.                          |
| `RESET_ADMIN_PASSWORD` | Optional; set to `true` to synchronize the configured administrator password at startup. |

Keep actual secrets only in `backend\.env`. The `.env` files are excluded by `.gitignore`.

### Frontend

`frontend\.env.example` contains:

```dotenv
VITE_API_URL=http://localhost:5000
```

Use the deployed backend URL when running outside local development.

## Running the Application

Start MongoDB first if using MongoDB Community Server.

### Backend

```cmd
cd backend
npm start
```

The backend seeds the initial administrator account, default services, and default counters when those records do not already exist.

### Frontend

```cmd
cd frontend
npm run dev
```

Open `http://localhost:5173` unless Vite reports a different local port.

## API Endpoints

The root and health endpoints do not require authentication. Other routes marked `Authenticated` require a JWT bearer token.

| Method  | Endpoint                           | Access                       | Purpose                                      |
| ------- | ---------------------------------- | ---------------------------- | -------------------------------------------- |
| `GET`   | `/`                                | Public                       | Application status response.                 |
| `GET`   | `/api/health`                      | Public                       | API health response.                         |
| `POST`  | `/api/register`                    | Public                       | Register a customer.                         |
| `POST`  | `/api/register/employee`           | Public                       | Submit an employee registration request.     |
| `POST`  | `/api/login`                       | Public                       | Login and receive a JWT session.             |
| `POST`  | `/api/employees`                   | Admin                        | Create an approved employee account.         |
| `GET`   | `/api/admin/employee-requests`     | Admin                        | List employee registration requests.         |
| `PATCH` | `/api/admin/employee-requests/:id` | Admin                        | Approve or reject an employee.               |
| `GET`   | `/api/services`                    | Public                       | List enabled services.                       |
| `GET`   | `/api/admin/services`              | Admin                        | List all services.                           |
| `POST`  | `/api/services`                    | Admin                        | Create a service.                            |
| `PATCH` | `/api/services/:id`                | Admin                        | Enable or disable a service.                 |
| `GET`   | `/api/queue`                       | Authenticated                | List active tickets and queue estimates.     |
| `GET`   | `/api/history`                     | Authenticated                | List customer history or staff-wide history. |
| `POST`  | `/api/tickets`                     | Customer                     | Generate a token for an enabled service.     |
| `POST`  | `/api/counters`                    | Admin                        | Create a service counter.                    |
| `GET`   | `/api/counters`                    | Authenticated                | List counters.                               |
| `POST`  | `/api/counters/:id/next`           | Employee or admin            | Call the next waiting ticket to a counter.   |
| `PATCH` | `/api/tickets/:id`                 | Customer, employee, or admin | Cancel, complete, or skip a ticket.          |
| `GET`   | `/api/analytics`                   | Admin                        | Get service-level ticket analytics.          |

All authenticated API requests use:

```http
Authorization: Bearer <jwt-token>
```

## User Roles

### Customer

- Register and login.
- View enabled services.
- Generate at most one active ticket for each service.
- View queue position and estimate.
- Cancel a waiting ticket.
- View personal ticket history.

### Employee

- Must register with the employee invitation code.
- Must be approved before login.
- Call the next waiting ticket.
- Complete or skip a ticket currently being served.
- View queue and token history.

### Administrator

- Login with the configured administrator account.
- Create approved employee accounts.
- Review pending employee requests.
- Create and enable or disable services.
- Create counters.
- Call, complete, or skip tokens.
- View all history and analytics.

## Employee Approval Workflow

1. The applicant selects Employee Registration.
2. The applicant submits an invitation code, name, email, password, and password confirmation.
3. The backend creates an employee with `approvalStatus: pending`.
4. The administrator receives a real-time employee-request notification.
5. The administrator approves or rejects the request.
6. Approved employees can log in; pending or rejected employees receive a login denial.

Existing employee records without an approval status are migrated to `pending` at startup. Existing `approved`, `pending`, and `rejected` statuses are preserved.

## Queue Management

- A global ticket-number sequence is incremented when a customer generates a token.
- Waiting tickets are sorted by ascending ticket number for FIFO processing.
- Calling a counter atomically changes a counter to busy and assigns the lowest-numbered waiting ticket.
- Completion or skipping sets the ticket end time and releases the counter.
- Customer cancellation is limited to the customer's own waiting ticket.
- ETA output combines queue position, active tokens, service counters, and valid completed-ticket durations.
- Invalid or missing completed-ticket timestamps are excluded from the average completion calculation.

## Security Improvements

The backend implements the following controls:

- Password hashing with bcrypt.
- JWT verification for REST routes and Socket.IO sessions.
- Role-based authorization middleware.
- Employee approval checks.
- Login rate limiting for repeated failed authentication attempts.
- Automatic reset of failed-attempt state after successful authentication.
- Removal of expired login-attempt records.
- Startup validation of JWT secret, administrator password, and employee invitation code strength.
- CORS origin configuration.
- Request JSON size limit.
- Existing-environment employee approval migration that does not automatically approve unknown employee history.

The login limiter is application-memory state, so it is suitable for a single-process deployment. A multi-instance deployment requires a shared limiter such as Redis.

## Known Limitations

- The queue is shared globally across services rather than maintained as separate service queues.
- ETA values are approximate estimates based on active tokens, counter count, and valid completed-service durations.
- Login rate limiting is stored in application memory and requires a shared store such as Redis for multi-instance deployments.
- Counter locks and ticket updates are separate database writes; a process crash may leave reconciliation for the startup counter-status restoration.
- Customer history is limited to the latest 100 records.
- Analytics aggregate all tickets currently stored in the database.
- The generated QR code uses the configured frontend URL, so a `localhost` URL is not accessible from another device.
- Hosting on Render may experience cold starts on free instances.
- Full production load, concurrency and security testing remain future work.

## Automated Tests

The backend test command is:

```cmd
cd backend
npm test
```

Complete backend suite result from the verified run:

| Result | Count |
| ------ | ----: |
| Passed |    11 |
| Failed |     0 |
| Total  |    11 |

Tests cover queue ETA calculations, invalid and negative queue inputs, safe counter counts, valid and invalid completion timestamps, and FIFO waiting-ticket ordering without mutating input.

The frontend production build was verified with:

```cmd
cd frontend
npm run build
```

These are previously reported development results, not a newly executed test run.

## Code0 AI Development Experience

The following AI-assisted activities occurred during this project's development and are documented without inventing additional outcomes.

### 1. Backend security review

**Actual prompt:** “Review my QueueSmart Hyper MERN Stack application's backend files. Identify bugs, security vulnerabilities, authentication issues, and missing validations. Suggest improvements without modifying any files.”

**Findings:** A backend review identified an employee approval migration concern, missing login rate limiting, and incomplete startup secret validation. Additional review areas included JWT middleware, Socket.IO authentication, CORS, queue operations, and input validation.

**Modifications:** No files were modified during this review.

**AI verification:** The relevant source files and backend routes were read directly to confirm the initial findings before implementation.

**Independent developer verification:** Pending manual confirmation of the reported findings and end-to-end security behavior.

### 2. Security verification and implementation

**Actual prompts:**

1. “Verify the three high-severity findings against the actual backend code. Propose minimal fixes for employee approval migration, login rate limiting, and secret validation. Preserve all existing functionality, authentication flows, database records, and API compatibility. Show the proposed changes before applying them.”
2. “Implement the proposed security improvements with these corrections: preserve existing employee statuses; implement failed-attempt rate limiting with successful-login reset and expired-record removal; validate JWT secret, admin password, and invitation-code strength; update `.env.example`; preserve existing functionality; and do not modify actual `.env` files or commit changes.”

**Findings:**

- The startup migration affected all records missing `approvalStatus`.
- `/api/login` had no failed-attempt rate limiting.
- Startup checked environment-variable presence but did not enforce all secret-strength requirements.

**Modifications:**

- Updated `backend/server.js`.
- Updated `backend/.env.example`.
- Unknown employee approval history is migrated to `pending`; existing `approved`, `pending`, and `rejected` statuses are preserved.
- Added login-attempt tracking, expiry pruning, and successful-login reset.
- Added startup strength validation.
- Actual `.env` files were not modified.

**AI verification:** The proposed changes were checked against the actual startup, login, and middleware source; no implementation changes were made during the proposal stage.

**Independent developer verification:** The existing backend test suite passed 11 tests with 0 failures after implementation. Manual end-to-end verification of login throttling and employee migration behavior is pending.

### 3. Root status route

**Actual prompt:** “Add a GET / route to backend/server.js that returns a JSON response containing the application name QueueSmart Hyper, a message stating QueueSmart Backend API is running successfully, and status active. Place the route before the 404 middleware.”

**Modifications:** Added `GET /` to `backend/server.js`.

**AI verification:** Backend syntax was checked and the complete backend test suite passed after the route was added.

**Independent developer verification:** The developer reported opening the deployed root URL and receiving the successful API status response. Regression testing of all other routes remains pending.

### 4. Queue edge-case and test review

**Actual prompt:** “Review backend/queue.js, backend/queue.test.js, and the queue-related routes in backend/server.js ... add appropriate automated unit tests.”

**Findings:**

- Duplicate active tickets could be created for the same customer and service.
- FIFO waiting-ticket ordering and ETA input edge cases were not fully covered.
- Completed-ticket averages could include missing or reversed timestamps.

**Modifications:**

- Updated `backend/queue.js` with safer ETA, average-duration, and FIFO helpers.
- Prevented duplicate active tickets in `backend/server.js`.
- Updated `backend/queue.test.js` with edge-case coverage.

**AI verification:** Queue source was reviewed, the implementation changes were inspected, and the complete backend suite was reported as passing 11 tests with 0 failures.

**Independent developer verification:** The developer reported successful token generation. The supplied screenshots show generated tokens, duplicate-ticket rejection, queue positions and ticket history. Full end-to-end testing of FIFO calling, completion, skipping and cancellation remains pending.

### 5. Technical assessment README

**Actual prompt:** “Review my complete QueueSmart Hyper project and update README.md professionally for a technical assessment submission... Document the actual prompts, findings, modifications, and test results from our conversation.”

**Modification:** Updated `README.md` with this submission documentation.

**AI verification:** The README content was checked against backend routes, frontend scripts, environment examples, models, and the observed test/build results.

**Independent developer verification:** The public repository and its README have been checked; the supplied screenshots were inspected and added. The developer reported successful deployment and login workflows. A fresh live regression test remains pending.

## Cloud deployment

Frontend: Render Static Site, root `frontend`, build `npm install && npm run build`, publish `dist`. Set `VITE_API_URL` to the backend URL above.

Backend: Render Web Service, root `backend`, build `npm install`, start `npm start`. Configure MongoDB Atlas connection and backend secrets privately. Set `CLIENT_ORIGIN` to the deployed frontend URL. Render supplies the listening port. Do not commit real credentials.

During deployment, the MongoDB connection string and administrator startup configuration were corrected. After configuration, the user reported successful backend deployment and customer registration on the deployed frontend.

## Manual verification and evidence

| Workflow | Evidence / status |
|---|---|
| Login page | Screenshot 1 |
| Customer registration and login | User reported success; dashboard shown |
| Generate tokens | Screenshot 3: Q-1 and Q-2 |
| Duplicate active token rejection | Screenshot 2 shows rejection message |
| Queue and history | Screenshots 4 and 9 show waiting tickets |
| Employee request | Screenshot 5 shows pending request and approval controls |
| Employee login | Screenshot 8 shows employee dashboard |
| Service and counter management | Screenshot 6 shows controls; creation not independently tested |
| QR feature | Screenshot 7 shows QR; scan not independently tested |
| Call next, complete, skip, cancel | Implemented in backend; full end-to-end execution not evidenced |
| API and database | User reported live backend status and successful registration; source reviewed, no new API/database integration tests run |

Independent review of the supplied server source confirms role checks, employee approval migration, failed-login tracking, secret validation, duplicate-ticket lookup, FIFO assignment and ticket status transitions. The queue helper and test files were not supplied for a new independent execution; the 11/11 result is from the existing README.

## Application screenshots

Actual deployed application screenshots supplied by the developer. Personal identifiers are masked where visible. No Code0 screenshots were supplied; its activities are documented from the pasted development record.

### Figure 1. Customer login and portal navigation

![Customer login and portal navigation](screenshots/01-login.jpg)

### Figure 2. Customer dashboard and duplicate-token rejection

![Customer dashboard and duplicate-token rejection](screenshots/02-customer-dashboard.jpg)

### Figure 3. Generated tokens Q-1 and Q-2, positions and estimates

![Generated tokens Q-1 and Q-2, positions and estimates](screenshots/03-active-tokens.jpg)

### Figure 4. Customer live queue and token history

![Customer live queue and token history](screenshots/04-live-queue.jpg)

### Figure 5. Administrator employee approval request

![Administrator employee approval request](screenshots/05-admin-approval.jpg)

### Figure 6. Administrator service and counter management

![Administrator service and counter management](screenshots/06-admin-management.jpg)

### Figure 7. QR join feature and analytics area

![QR join feature and analytics area](screenshots/07-qr.jpg)

### Figure 8. Employee dashboard and service counters

![Employee dashboard and service counters](screenshots/08-employee.jpg)

### Figure 9. Employee live queue and history

![Employee live queue and history](screenshots/09-employee-queue.jpg)

## Conclusion

QueueSmart Hyper demonstrates a deployed MERN queue-management workflow with digital tokens, role-based portals, live updates and administrative controls. The reported automated tests and supplied screenshots support the core implementation; remaining end-to-end and production checks are identified above.
