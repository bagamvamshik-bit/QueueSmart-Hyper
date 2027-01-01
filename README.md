# QueueSmart Hyper
MERN digital queue management for a campus service desk.
## Features
Customer registration and login, employee and administrator accounts, JWT authorization, bcrypt hashing, MongoDB users/services/tickets/counters, FIFO processing, atomic token numbering and ticket claims, live Socket.IO updates, estimated waiting time, cancellation, token history, service analytics and QR joining. Administrators add employees, services and counters.
## Architecture
React/Vite → Express REST API + Socket.IO → Mongoose → MongoDB.
## Setup (Windows CMD)
Install Node.js 22.12+ and MongoDB Community Server or use Atlas.
Extract the ZIP and open the QueueSmart folder in VS Code.
Terminal 1:
```cmd
cd backend
copy .env.example .env
notepad .env
npm install
npm start
```
Set MONGO_URI, a strong ADMIN_PASSWORD and random JWT_SECRET before starting. Initial admin, three services and two counters are seeded automatically. Use a fresh database. Never commit .env.
Terminal 2:
```cmd
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. Sign in with the configured admin email/password, create an employee, and register a customer in another browser window. Generate tokens, call next, complete or skip, and inspect analytics.
## Tests
Run `npm test` in backend and `npm run build` in frontend. Verify registration, duplicate emails, unauthorized admin actions, disabled services, simultaneous counter claims, FIFO, cancellation, persistence and live updates in separate browsers.
## Limitations
Single organization, shared global FIFO across services, all staff can operate any counter, approximate ETA, no password reset or rate limiting, no deployment. Counter locking and ticket updates are separate writes; a crash may require restart to reconcile. History limited to latest 100 records; analytics aggregate all time. QR uses current frontend URL, so localhost is not accessible from other devices. Integration testing is required before submission.
## Code0 experience
Record 3–5 genuine activities after using the required extension: schema/index review, authorization review, concurrency review, frontend live update debugging, and testing. For each include actual prompt, accepted/rejected changes, independent verification and outcome. No Code0 usage is claimed here.
## Screenshots and submission
Add screenshots of customer, employee and admin views after running the app. Create a public GitHub repository and push source code, README and screenshots, excluding secrets and node_modules.
