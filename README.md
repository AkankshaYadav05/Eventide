# Eventide — Event Ticket Booking System

A full-stack event discovery and ticket-booking application. The frontend uses React, Vite and Tailwind CSS. The REST API uses Node.js, Express and MongoDB/Mongoose.

> **Assessment status:** This repository is an improved implementation based on the supplied Bolt project. Automated tests are included but have not been executed in this environment. Do not treat the test suite as passing until you run it locally and record the actual output. The original Bolt project used Supabase; the app has been migrated in source to the Express/MongoDB API. You must configure your own database and verify the complete integration before submission.

## Features

- User registration and login with bcrypt password hashing and JWT authentication.
- Role-based admin authorization; public registration always creates a normal user.
- Upcoming event listing, event search, category/date/venue/name/price filters.
- Admin event creation, editing, archiving and seat additions.
- Ticket booking with whole-number validation, inventory protection and price snapshots.
- Booking history and owner-only cancellation before event start.
- Booking/cancellation transactions to protect seat inventory from concurrent updates.
- Responsive React interface with INR price formatting and direct routes for discovery, event details, sign in, registration, bookings, and the admin workspace.

## Technology

- Frontend: React 18, Vite, Tailwind CSS, Lucide icons, Fetch API.
- Backend: Node.js (ES modules), Express, Mongoose, MongoDB Atlas.
- Security: JWT, bcryptjs, Helmet, CORS, express-rate-limit.
- Testing: Jest, Supertest, MongoDB Memory Server / replica set.

## Repository layout

```text
project/
├── backend/
│   ├── src/config/          # MongoDB connection
│   ├── src/models/          # User, Event, Booking
│   ├── src/middleware/      # JWT and admin guards
│   ├── src/routes/          # REST API routes
│   ├── src/services/        # Transactional booking logic
│   ├── scripts/             # Demo seed and admin provisioning
│   └── tests/               # API and business-rule tests
├── src/                     # React SPA
├── prompts/                 # Add complete, unedited AI session exports
├── screenshots/             # Add genuine application screenshots
├── .env.example
└── README.md
```

## Prerequisites

- Node.js 20 or newer.
- MongoDB Atlas cluster configured as a replica set (Atlas provides this), or a local replica-set MongoDB deployment. Transactions do not work on a standalone MongoDB server.
- npm.

## Environment setup

1. Copy `.env.example` to `.env` in the project root and set `VITE_API_URL`.
2. Create `backend/.env` from `backend/.env.example` and set `MONGODB_URI`, a long random `JWT_SECRET` (at least 32 characters), and `CLIENT_ORIGIN`.
3. Never commit `.env` or database credentials.

Example frontend `.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Example backend `.env`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>?retryWrites=true&w=majority
JWT_SECRET=<long-random-secret-at-least-32-characters>
CLIENT_ORIGIN=http://localhost:5173
```

## Install and run

Terminal 1 — backend:

```bash
cd backend
npm install
npm run dev
```

Terminal 2 — frontend (from repository root):

```bash
npm install
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. Check API health at `http://localhost:5000/api/health`.

## Demo data and admin account

After configuring `backend/.env`:

```bash
cd backend
npm run seed
```

Register a normal account through the app first. To grant admin privileges to that specific registered account, set `ADMIN_EMAIL` temporarily in `backend/.env` and run:

```bash
npm run make-admin
```

From the project root, the equivalent command is `npm --prefix backend run make-admin`. Remove `ADMIN_EMAIL` afterward and sign in again using **Admin**. Regular accounts cannot access the admin dashboard; do not expose an admin promotion endpoint to public users.

## REST API

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register user |
| POST | `/api/auth/login` | Public | Login and receive JWT |
| GET | `/api/auth/me` | User | Validate session |
| GET | `/api/admin/dashboard` | Admin | Dashboard capacity and booking metrics |
| GET | `/api/events` | Public | Upcoming events |
| GET | `/api/events/search` | Public | Search/filter events |
| POST | `/api/events` | Admin | Create event |
| PUT | `/api/events/:id` | Admin | Update event |
| DELETE | `/api/events/:id` | Admin | Archive event, preserving history |
| POST | `/api/events/:id/add-seats` | Admin | Increase capacity and availability |
| POST | `/api/events/:id/book` | User | Book tickets |
| GET | `/api/bookings/me` | User | List own bookings |
| POST | `/api/bookings/:id/cancel` | Owner | Cancel before event starts |

Pass `Authorization: Bearer <token>` to protected endpoints. Search accepts `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice` query parameters.

## Frontend routes

| Route | Purpose |
|---|---|
| `/` | Discover and filter upcoming events |
| `/events/:id` | Open event details |
| `/login` | Sign in |
| `/admin/login` | Administrator sign in |
| `/register` | Create an account |
| `/bookings` or `/my-bookings` | View and cancel your bookings |
| `/admin` | Admin-only dashboard with event and booking metrics |
| `/admin/events` | Admin event management |
| `/admin/events/new` | Publish an event |
| `/admin/events/:id/edit` | Edit an event |

Routes support direct navigation and browser back/forward. Admin routes require an admin account.

## Business rules implemented

- Unique event code enforced by a MongoDB unique index.
- Ticket quantity must be a positive integer and cannot exceed availability.
- Past/started events cannot be booked.
- Booking stores `ticket_price_at_booking` and `total_price`.
- Booking and cancellation update inventory in MongoDB transactions.
- A booking can only be cancelled by its owner, once, before the event starts.
- Events with confirmed bookings cannot be archived; archived events retain historical booking references.
- Registration cannot set the admin role.

## Tests

Backend test files are in `backend/tests/` and use Jest + Supertest with MongoDB Memory Server. The booking tests use an in-memory replica set because MongoDB transactions require replica-set support.

```bash
cd backend
npm install
npm test
npm run test:coverage
```

**Important:** Run these commands locally. Add the actual terminal output and coverage summary to the assessment submission. No passing test report is claimed in this README before execution.

## Screenshots

Add genuine screenshots of the home page, event search, registration/login, booking confirmation, My Bookings and admin dashboard to `screenshots/`. No screenshots are included yet.

## My AI Usage

AI assistance was used to review the initial Bolt-generated source, identify assessment gaps, scaffold the Express/Mongoose API, propose test cases, and help refactor the frontend API integration. All generated code must be reviewed and run locally by the project author. The author should update this section with the exact AI tools used, specific sessions/tasks, manual changes, verification performed, and personal reflection before submission.

## AI conversation exports

Place complete, unedited exports of every AI session used for this assessment in `prompts/`. Do not use summaries or fabricated transcripts. Export the sessions from the relevant AI tools and redact credentials or private information only.

## Git/TDD evidence

The supplied ZIP did not include a `.git` directory, so no prior commit history can be verified or reconstructed. Initialize a fresh Git repository and create honest, incremental test-first commits while continuing development. Do not backdate commits or claim tests preceded implementation if they did not.
