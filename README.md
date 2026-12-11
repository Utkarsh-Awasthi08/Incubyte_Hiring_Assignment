# StagePass — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built using strict **Test-Driven Development (TDD: Red-Green-Refactor)**, **SOLID principles**, and a **clean layered architecture**.

Users can register/log in, discover upcoming events, search and filter by multiple criteria, book tickets atomically, and manage or cancel eligible bookings. Admins can create, update, and delete events as well as top up available seats.

---

## Architecture & Design Highlights

### 1. Layered Backend Architecture & SOLID Principles
The backend (`/backend`) enforces a strict separation of concerns:

`Routes → Controllers → Services → Repositories → Prisma ORM (SQLite / PostgreSQL)`

* **Routes (`src/routes/`)**: Define HTTP endpoints and apply `authenticate` and `requireAdmin` JWT middleware.
* **Controllers (`src/controllers/`)**: Parse HTTP parameters/body and delegate to Services; errors flow automatically to the centralized `errorHandler` middleware (`src/middleware/error.middleware.ts`) using semantic `AppError` classes (`src/errors/app-error.ts`).
* **Services (`src/services/`)**: Contain **100% of business rules** (bcrypt password hashing, JWT generation, unique `eventCode` checks, search validation, booking price snapshots, past-event guards, ownership verification, and transactional orchestration). Services depend on repository **interfaces** (`IUserRepository`, `IEventRepository`, `IBookingRepository`) for Dependency Inversion and isolated unit testing.
* **Repositories (`src/repositories/`)**: Encapsulate Prisma database queries and atomic `$transaction` unit-of-work blocks (`decrementEventSeatsIfAvailable`, `markBookingCancelledIfConfirmed`) to prevent seat overselling or double-refunds under concurrency.
* **Validators (`src/validators/`)**: Pure input and query-parameter validation modules (`common.validator.ts`, `event.validator.ts`).

### 2. Test-Driven Development (TDD)
All backend features were built strictly following **Red → Green → Refactor** commit cycles:
1. **Red**: Failing integration tests (Supertest against isolated `prisma/test.db`) and unit tests (mocked repositories) written and committed before implementation.
2. **Green**: Layered implementation built to pass all tests.
3. **Refactor**: Logic extracted into centralized error middleware, pure validators, and optimized transactions while verifying full coverage (`98.17%` backend statements across `102` backend tests + `14` frontend tests — see [TEST_REPORT.md](./TEST_REPORT.md)).

### 3. Database Portability
Configured with **Prisma ORM + SQLite** (`file:./dev.db` for development and `file:./test.db` for tests) so it runs locally with zero external dependencies, and can be switched to **PostgreSQL** by updating `provider = "postgresql"` in `backend/prisma/schema.prisma` and changing `DATABASE_URL`.

---

### Repository Structure

```text
.
├── backend/       # Express + TypeScript + Prisma (SQLite) REST API & Jest tests
├── frontend/      # React + Vite + Tailwind CSS SPA & Vitest component tests
├── prompts/       # Unedited raw AI session transcripts (.jsonl)
├── README.md      # Project documentation, setup guide, and AI usage reflection
└── TEST_REPORT.md # Full test suite execution summary and coverage metrics
```

---

## Tech Stack

* **Backend**: Node.js, TypeScript, Express 5, Prisma ORM (`sqlite`), `bcrypt`, `jsonwebtoken`, Jest, Supertest
* **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router v7, Axios, Lucide Icons, Vitest, React Testing Library

---

## API Overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API & database connectivity check |
| `POST` | `/api/auth/register` | Public | Register a new `USER` or `ADMIN` and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT (`userId`, `role`) |
| `GET` | `/api/events` | Authenticated | List all upcoming events (`dateTime > now`) |
| `GET` | `/api/events/search` | Authenticated | Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin only | Create a new event (enforces unique `eventCode`) |
| `PUT` | `/api/events/:id` | Admin only | Update an existing event |
| `DELETE` | `/api/events/:id` | Admin only | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin only | Add whole-number seats (`>= 1`) to an event |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically book tickets (`>= 1` and `<= seatsAvailable`) for upcoming events |
| `GET` | `/api/bookings/me` | Authenticated | View logged-in user's bookings with event details |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel `CONFIRMED` booking before event starts and restore seats |

---

## Getting Started Locally

### Prerequisites
* **Node.js** `v20+` (developed on `v22.13.0`)
* **npm** `v10+`

### 1. Backend Setup

```bash
cd backend
npm install
```

Create `.env` from the example template (skip if already present):

```bash
cp .env.example .env
```

Default `.env`:
```env
PORT=4000
NODE_ENV=development
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace-with-a-secure-random-secret"
```

Run database migrations and seed sample data:

```bash
npx prisma migrate dev
npm run seed
```

Start the backend development server (runs on `http://localhost:4000`):

```bash
npm run dev
```

### 2. Frontend Setup

In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` requests automatically to `http://localhost:4000` (configurable via `VITE_API_URL` in `frontend/.env`).

### Seeded Test Accounts

Running `npm run seed` in `/backend` creates 6 sample events across categories plus two ready-to-use accounts:

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@stagepass.com` | `AdminPass123!` |
| **User** | `user@stagepass.com` | `UserPass123!` |

*(You can also register new `USER` or `ADMIN` accounts directly from the `/register` page.)*

---

## Running Tests

### Backend (Jest + Supertest + Isolated `test.db`)
```bash
cd backend
npm test              # Runs all 10 suites (102 tests) against prisma/test.db
npm run test:coverage # Runs suite with full statement/branch/function/line coverage
```

### Frontend (Vitest + React Testing Library)
```bash
cd frontend
npm test              # Runs all 6 test files (14 tests)
npm run build         # Runs TypeScript check (tsc --noEmit) and Vite production build
```

See [TEST_REPORT.md](./TEST_REPORT.md) for the complete breakdown of test suites and coverage metrics.

### Test Suite Summary

| Suite | Runner | Files / Suites | Tests Passed | Coverage / Status |
| --- | --- | --- | --- | --- |
| Backend API & Services | Jest + Supertest | 10 suites | 102 / 102 | 98.17% statements, 98.10% lines |
| Frontend UI & Client | Vitest + Testing Library | 6 files | 14 / 14 | `tsc --noEmit && vite build` passed |

---

## Screenshots

> **Instructions for adding screenshots:**
> 1. Run both backend (`npm run dev`) and frontend (`npm run dev`), then visit `http://localhost:5173`.
> 2. Capture screenshots of the flows below and save them into `docs/screenshots/` at the repository root.
> 3. Uncomment the Markdown image tags below once the files are saved.

* **Login & Register Views** — `docs/screenshots/01-login.png`
* **Upcoming Events Dashboard & Search Filters** — `docs/screenshots/02-events-dashboard.png`
* **Booking Modal (Live Price Calculation)** — `docs/screenshots/03-booking-modal.png`
* **My Bookings & Conditional Cancellation** — `docs/screenshots/04-my-bookings.png`
* **Admin Panel (CRUD & Add Seats)** — `docs/screenshots/05-admin-panel.png`

<!--
![Login Screen](docs/screenshots/01-login.png)
![Upcoming Events Dashboard](docs/screenshots/02-events-dashboard.png)
![Booking Modal](docs/screenshots/03-booking-modal.png)
![My Bookings](docs/screenshots/04-my-bookings.png)
![Admin Panel](docs/screenshots/05-admin-panel.png)
-->

---

## My AI Usage

### AI Tools Used
* **Antigravity** (AI coding assistant): Used across Phases 0–6 for project scaffolding, TDD test authoring, layered TypeScript/Prisma implementation, refactoring, React + Tailwind UI development, seed script creation, and documentation.

### How Antigravity Was Used Across Phases
* **Phase 0 (Monorepo & DB Setup)**: Bootstrapped `/backend` (Express 5, TypeScript, Prisma 6 with SQLite, Jest/Supertest, isolated `.env.test` configuration), designed the `User`, `Event`, and `Booking` schema, and validated the setup with a Red → Green `GET /api/health` endpoint.
* **Phase 1 (Authentication & Authorization)**: Authored failing integration and unit tests before writing `UserRepository`, `AuthService` (`bcrypt` + JWT), `AuthController`, `authenticate`/`requireAdmin` middleware, and later refactored into centralized `AppError` classes and `errorHandler` middleware.
* **Phase 2 (Event Management & Search)**: Followed Red → Green → Refactor to implement `EventRepository`, `EventService`, and `/api/events` CRUD + multi-criteria search routes, then extracted pure input/query validation into `src/validators/event.validator.ts`.
* **Phase 3 (Bookings & Seat Management)**: Wrote comprehensive transaction and edge-case tests first, implemented `BookingRepository` using Prisma `$transaction` with atomic conditional updates (`updateMany` guards), and refactored shared positive-integer validation and transaction queries.
* **Phase 4 & Phase 5 (Frontend SPA & Seed Script)**: Built the React + Vite + Tailwind CSS application (`client.ts` Axios interceptors, `AuthContext`, `ToastContext`, `Navbar`, `LoginPage`, `RegisterPage`, `EventsPage` + `SearchFilterBar`, `BookingModal`, `MyBookingsPage`, `AdminPage` + `EventFormModal`), frontend Vitest component suites, and the idempotent `prisma/seed.ts` script.
* **Phase 6 (Verification & Documentation)**: Added an end-to-end API journey test (`e2e.flow.test.ts`), generated `TEST_REPORT.md` from actual test and coverage output, audited commit trailers, and documented setup instructions in `README.md`.

### How TDD & Engineering Standards Were Enforced
* Every backend feature began with failing Jest/Supertest specs committed explicitly as `test(...): ...` (`RED`) before any `src/` implementation existed (`feat(...): ...` `GREEN`), followed by structural cleanup (`refactor(...): ...`).
* Business rules were kept strictly inside `Services`, isolated behind repository interfaces so unit tests could verify edge cases (like concurrent seat exhaustion and double-cancel prevention) without leaking SQLite details.
* Every AI-assisted commit includes `Co-authored-by: Antigravity <antigravity@users.noreply.github.com>`, and the complete, unedited AI session transcripts are archived in [`prompts/`](./prompts/) (`prompts/antigravity-main-session.jsonl` and `prompts/antigravity-browser-subagent.jsonl`, with only local paths, personal email, and unrelated browser cookies redacted).

### Reflection on AI Impact
Working with Antigravity accelerated boilerplate generation, TypeScript wiring, and comprehensive edge-case test coverage while keeping architectural control grounded in TDD. Importantly, several subtle real-world bugs were caught early during design and test verification—such as avoiding SQLite-incompatible `mode: 'insensitive'` Prisma filters, ensuring the Axios `401` interceptor ignores `/auth/login` failures so login error banners render properly, protecting seat decrements with atomic conditional updates inside `$transaction`, and avoiding macOS AirPlay Receiver's port `5000` conflict by running the backend on port `4000`. Enforcing strict Red-Green-Refactor cycles ensured every generated component was backed by executable tests rather than assumed correctness.
