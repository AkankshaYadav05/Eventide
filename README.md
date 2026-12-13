# Eventide — Event Ticket Booking System

Eventide is a full-stack event discovery and ticket-booking SPA with two account types: attendees, who find and book upcoming events, and organizers, who publish and manage their own events.

## Features

### Attendees

- Register and sign in with email and password.
- Browse upcoming events and filter by name, venue, category, dates, and price.
- View event details and book available tickets.
- Use the attendee dashboard to browse upcoming events, book tickets, and review all personal bookings.
- Cancel eligible bookings before an event starts.

### Event organizers

- Register through `/organizer/register` and sign in at `/organizer/login`.
- Create, edit, archive, and add seats to events through `/organizer/events`.
- See event and booking metrics for events they own on `/organizer`.
- Organizer ownership is enforced by the API; organizers cannot modify another organizer's events.
- Their events appear in the public event catalogue and attendees can book them.
- Existing legacy admin accounts are downgraded to organizer access when the API starts.

### API and data

- Express REST API backed by MongoDB and Mongoose.
- JWT authentication and role-based authorization.
- Transactional ticket booking and cancellation to protect seat inventory.
- Ticket price and total are saved on each booking.
- Search supports event name, venue, category, date range, and price range.

## Technology

- Frontend: React 18, Vite, Tailwind CSS, Lucide React, Fetch API.
- Backend: Node.js 20+, Express, Mongoose, MongoDB.
- Security: JWT, bcryptjs, Helmet, CORS, express-rate-limit.
- Tests: Jest, Supertest, MongoDB Memory Server.

## Requirements

- Node.js 20 or newer and npm.
- MongoDB Atlas or a local MongoDB replica set. Booking and cancellation use MongoDB transactions, which require a replica set; a standalone MongoDB server is insufficient.

## Run locally

### 1. Configure environment variables

From the project root, copy the example files:

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
```

On macOS/Linux, use `cp .env.example .env` and `cp backend/.env.example backend/.env`.

Set these values in `backend/.env`:

| Variable | Description |
|---|---|
| `PORT` | API port; defaults to `5000`. |
| `MONGODB_URI` | Connection string for a MongoDB replica set. |
| `JWT_SECRET` | Random secret of at least 32 characters. Do not commit it. |
| `CLIENT_ORIGIN` | Comma-separated frontend origins allowed by the API, normally `http://localhost:5173`. |

Set `VITE_API_URL` in the root `.env` to the API base URL:

```env
VITE_API_URL=http://localhost:5000/api
```

Never commit `.env` files or real credentials. The example MongoDB URI is a placeholder and must be replaced.

### 2. Install dependencies

Run these commands from the project root:

```powershell
npm install
npm --prefix backend install
```

### 3. Start the API and frontend

In terminal 1, from the project root:

```powershell
npm --prefix backend run dev
```

In terminal 2, from the project root:

```powershell
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Check the API at `http://localhost:5000/api/health`.

## Demo events and organizer accounts

### Load demo events (optional)

After configuring `backend/.env` and connecting to MongoDB, run:

```powershell
npm --prefix backend run seed
```

The seed script inserts its demo events if their event codes do not already exist. It does not replace existing events.

Anyone can register an organizer account at `/organizer/register`. Organizers can publish events and manage only the events they create. Attendees can browse and book any upcoming event.

## Application routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Discover and filter upcoming events. |
| `/events/:id` | Public | View event details. |
| `/login` | Attendee | Attendee sign-in. |
| `/register` | Public | Create an attendee account. |
| `/dashboard` | Attendee | Browse upcoming events and see all personal bookings. |
| `/bookings` or `/my-bookings` | Attendee | View and cancel personal bookings. |
| `/organizer/register` | Public | Create an organizer account to publish and manage owned events. |
| `/organizer/login` | Organizer | Organizer sign-in. |
| `/organizer` | Organizer | Organizer dashboard with owned-event metrics. |
| `/organizer/events` | Organizer | Create and manage owned events. |
| `/organizer/events/new` | Organizer | Create an event. |
| `/organizer/events/:id/edit` | Event owner | Edit an owned event. |

## REST API

Send `Authorization: Bearer <token>` with protected requests. Public registration accepts only `role: "user"` or `role: "organizer"`. If the role is omitted, registration creates an attendee.
Passwords must contain at least six characters.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register an attendee or organizer and return a token. |
| `POST` | `/api/auth/login` | Public | Sign in; `role` (`user` or `organizer`) must match the account role. |
| `GET` | `/api/auth/me` | Authenticated | Validate the current session. |
| `GET` | `/api/events` | Public | List upcoming events. |
| `GET` | `/api/events/search` | Public | Search events. Accepts `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice`. |
| `GET` | `/api/events/mine` | Organizer | List the caller's events. |
| `POST` | `/api/events` | Organizer | Create an event; the API assigns ownership to the caller. |
| `PUT` | `/api/events/:id` | Event owner | Update an event the organizer owns. |
| `DELETE` | `/api/events/:id` | Event owner | Archive an event while preserving booking history. |
| `POST` | `/api/events/:id/add-seats` | Event owner | Increase event capacity and available seats. |
| `POST` | `/api/events/:id/book` | Authenticated attendee | Book tickets. Body: `{"tickets": 2}`. |
| `GET` | `/api/bookings/me` | Authenticated attendee | List the signed-in user's bookings. |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel an eligible booking. |
| `GET` | `/api/organizer/dashboard` | Organizer | Return metrics and upcoming events for the organizer's own events. |

## Business rules

- Event codes are unique.
- Ticket quantities must be positive whole numbers and cannot exceed available seats.
- Events that have started cannot be booked.
- A booking records the user, event, ticket count, booking time, status, and price snapshot.
- Only the booking owner can cancel, only before the event starts, and only once.
- Cancellation restores the booked seats.
- Events with confirmed bookings cannot be archived.
- Organizers can manage only events whose `created_by` owner matches their account; public event discovery and booking remain available across all events.

## Tests and verification report

### Run checks

From the project root:

```powershell
npm run build
npm run lint
npm run typecheck
npm --prefix backend test
npm --prefix backend run test:coverage
```

The backend tests use MongoDB Memory Server. The booking tests require its replica-set mode.

### Latest recorded results

Results below reflect checks run after organizer support was added; rerun the full suite in the submission environment and update this report with the final output.

| Check | Result |
|---|---|
| `npm run build` | Passed. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm --prefix backend test -- --runTestsByPath tests/cors.test.js` | Passed: 3 tests. |
| Organizer API tests (`auth`, `events`, `organizer`) | Blocked: MongoDB Memory Server attempted to download a 599.7 MB MongoDB binary, did not finish, and Jest setup hooks timed out before the API assertions could run. |
| Coverage report | Not available because the MongoDB-backed test run did not complete successfully. |

Do not treat the MongoDB-backed tests as passing until a complete local run succeeds with the database binary available.

## Screenshots

<img width="870" height="400" alt="image" src="https://github.com/user-attachments/assets/ee72a47b-432b-4c1f-b683-ada277027184" />
<img width="870" height="401" alt="image" src="https://github.com/user-attachments/assets/e54bedc4-904a-405c-949a-a9d24cf32754" />
<img width="953" height="407" alt="image" src="https://github.com/user-attachments/assets/cc7a5ed9-4380-438e-903d-ee8c2e213cd7" />
<img width="678" height="405" alt="image" src="https://github.com/user-attachments/assets/1a1369cc-9eac-4471-82c4-e7e11f4eaa99" />
<img width="666" height="562" alt="image" src="https://github.com/user-attachments/assets/36b84a7f-1781-419f-b07f-ea3834c4b4cc" />
<img width="867" height="508" alt="image" src="https://github.com/user-attachments/assets/c1e1dc04-a34d-4cc1-8a51-bb2a17a69bc4" />


## My AI Usage

**Tool used:** GitHub Copilot in VS Code (Copilot SDK assistant).

**How it was used:** Copilot assisted with reviewing the existing React/Express/MongoDB code against the kata requirements; tracing authentication, role guards, routes, and booking flows; implementing UI, route, CORS, organizer dashboard, and event ownership changes; adding focused regression tests; and preparing this documentation. The project remains responsible for reviewing the generated changes, configuring the database, running the full tests, and validating the application.

**Reflection:** AI assistance made it faster to navigate the codebase and identify mismatches between the UI and backend (including role setup and local CORS origins). It did not replace verification: build, lint, type-check, and the isolated CORS API tests passed. MongoDB-dependent organizer tests could not reach their assertions because the test database binary download stalled. Public event creation uses organizer accounts scoped to their own events.

Before submission, personalize this reflection with your own experience and discuss the specific suggestions you accepted, changed, or rejected.

## AI conversation exports

The `prompts/` directory currently contains instructions, not complete AI conversation exports. Add an unedited export of every assessment-related AI session before submission. If a tool cannot export its history, follow the assessment instructions to provide a complete transcript; do not substitute a summary. Redact credentials and private information, but do not rewrite or selectively shorten the conversations.

## TDD, Git, and submission readiness

- The backend test files cover authentication, event routes, organizer dashboard access, bookings, and CORS. This workspace has no Git metadata, so a Red-Green-Refactor commit history cannot be verified; do not claim that existing changes were committed test-first.
- The assessment requires a **new public Git repository or Git bundle** whose first commit is dated after the assessment was received. Create and verify that repository separately; do not reuse an unrelated kata repository.
- For each future AI-assisted commit, use a descriptive message and include two blank lines followed by the Copilot co-author trailer:

  
  
