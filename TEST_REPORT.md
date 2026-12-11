# Test Report — StagePass Event Ticket Booking System

Generated after completing all implementation and refactoring phases across `/backend` and `/frontend`.

## Summary

| Layer | Runner | Suites / Files | Passed | Failed | Duration | Build / Typecheck |
| --- | --- | --- | --- | --- | --- | --- |
| Backend (`/backend`) | Jest + Supertest (`--runInBand --coverage`) | 10 suites | 102 | 0 | 12.18 s | `tsc` passed (0 errors) |
| Frontend (`/frontend`) | Vitest + React Testing Library (`jsdom`) | 6 files | 14 | 0 | 2.08 s | `tsc --noEmit && vite build` passed (0 errors) |
| **Total** | — | **16 suites/files** | **116** | **0** | **14.26 s** | **All checks green** |

> Note: Backend integration tests run against an isolated SQLite test database (`backend/prisma/test.db` via `.env.test` and `tests/globalSetup.ts`) so development data (`backend/prisma/dev.db`) is never modified during test runs.

---

## Backend Coverage Metrics (`npm run test:coverage`)

| File / Directory | % Stmts | % Branch | % Funcs | % Lines |
| --- | ---: | ---: | ---: | ---: |
| **All files** | **98.17%** | **83.22%** | **99.09%** | **98.10%** |
| `src/app.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/config` (`env.ts`, `prisma.ts`) | 100.00% | 60.00% | 100.00% | 100.00% |
| `src/controllers` | 98.24% | 53.84% | 100.00% | 98.24% |
| `src/errors/app-error.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/middleware` (`auth`, `error`) | 92.00% | 80.95% | 100.00% | 91.48% |
| `src/repositories` | 98.14% | 88.88% | 96.42% | 98.11% |
| `src/routes` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/services` (`auth`, `event`, `booking`, `health`) | 100.00% | 94.73% | 100.00% | 100.00% |
| `src/validators` (`common`, `event`) | 96.73% | 87.23% | 100.00% | 96.42% |

---

## Backend Test Suites (`10 passed, 102 tests`)

1. **`tests/health.test.ts` (3 tests)**
   - Verifies `.env.test` database isolation (`NODE_ENV=test`, `DATABASE_URL=file:./test.db`).
   - Verifies `GET /api/health` returns `200 OK` with live SQLite connectivity and timestamp.
   - Verifies `503` fallback when database ping fails.

2. **`tests/auth.test.ts` (16 tests)**
   - `POST /api/auth/register`: default `"USER"` role, explicit `"ADMIN"` role, `bcrypt` password hashing, JWT verification, omission of `passwordHash`, case-insensitive duplicate email rejection (`409`), and validation errors (`400`) for name, email, password, and role.
   - `POST /api/auth/login`: case-insensitive email normalization, JWT payload (`userId`, `role`), wrong password (`401`), non-existent user (`401`), and missing/invalid inputs (`400`).

3. **`tests/auth.service.test.ts` (5 tests)**
   - Isolated unit tests verifying `AuthService` with mocked `IUserRepository`.

4. **`tests/auth.middleware.test.ts` (8 tests)**
   - Unit and Supertest router tests for `authenticate` (valid Bearer token, missing header, non-Bearer format, wrong secret, expired token) and `requireAdmin` (`ADMIN` allowed, `USER` -> `403`, missing `req.user` -> `401`).

5. **`tests/error.middleware.test.ts` (7 tests)**
   - Verifies `AppError` status mapping (`400`, `401`, `403`, `404`, `409`), malformed JSON payload `400`, and sanitized `500` responses.

6. **`tests/events.test.ts` (27 tests)**
   - `401` auth guards across all `/api/events` endpoints.
   - `POST /api/events`: `ADMIN` creation (`201`), `USER` rejection (`403`), duplicate `eventCode` (`409`), field validation (`400`).
   - `GET /api/events`: excludes past events (`dateTime <= now`) and sorts chronologically.
   - `GET /api/events/search`: filters by `name`, `venue`, `category`, `startDate`/`endDate`, `minPrice`/`maxPrice`, combined queries, and invalid filter range rejections (`400`).
   - `PUT /api/events/:id` & `DELETE /api/events/:id`: `ADMIN` updates/deletes, keeping own `eventCode`, rejecting another event's `eventCode` (`409`), `USER` -> `403`, missing event -> `404`.

7. **`tests/event.service.test.ts` (5 tests)**
   - Isolated unit tests for `EventService` validation, uniqueness, and not-found handling.

8. **`tests/bookings.test.ts` (26 tests)**
   - `401` guards on booking and `add-seats` endpoints.
   - `POST /api/events/:id/book`: atomic seat decrement, `totalPrice` snapshot at booking time, booking down to `0` seats, rejection of `0`/negative/decimal/string/missing/excess ticket counts without changing `seatsAvailable`, past-event rejection, and `404` on missing event.
   - `POST /api/events/:id/add-seats`: `ADMIN` increment (`200`), `USER` -> `403`, invalid seat counts (`400`), missing event (`404`).
   - `GET /api/bookings/me`: user isolation and included `event` metadata.
   - `POST /api/bookings/:id/cancel`: owner cancellation before start restoring seats, double-cancel prevention (`400`), other user / admin rejection (`403`), past-event rejection (`400`), missing booking (`404`).

9. **`tests/booking.service.test.ts` (4 tests)**
   - Unit tests verifying `BookingService` rounded pricing and concurrency guards (`decrementEventSeatsIfAvailable`, `markBookingCancelledIfConfirmed`) inside transactions.

10. **`tests/e2e.flow.test.ts` (1 test)**
    - End-to-end API lifecycle across health check, admin/user registration and login, event creation, upcoming listing, search filtering, ticket booking, `GET /api/bookings/me`, booking cancellation, `add-seats`, event update, and event deletion against SQLite.

---

## Frontend Test Suites (`6 passed, 14 tests`)

1. **`tests/apiClient.test.ts` (3 tests)** — JWT attachment from `localStorage`, `401` logout/handler trigger on protected calls, and preserving inline errors on `401` from `/auth/login`.
2. **`tests/AuthPages.test.tsx` (3 tests)** — Client-side validation, login navigation, and registration with `ADMIN` role support.
3. **`tests/EventsDashboard.test.tsx` (3 tests)** — Role-based `Admin Panel` link visibility in `Navbar`, `"Sold Out"` / `"Event Started"` disabled button states, and `SearchFilterBar` integration with `eventsApi.search` / reset.
4. **`tests/BookingFlow.test.tsx` (2 tests)** — `BookingModal` quantity selection, live total price calculation, booking confirmation toast, seat refresh, and error banner display.
5. **`tests/MyBookingsPage.test.tsx` (1 test)** — Conditional `"Cancel"` button visibility (only on `CONFIRMED` upcoming bookings) and cancellation UI update.
6. **`tests/AdminPage.test.tsx` (2 tests)** — Admin route protection (`USER` redirected away from `/admin`), `Add Seats`, event creation with duplicate-code error handling, event editing, and confirmed event deletion.

---

## How to Reproduce

```bash
# Backend tests & coverage
cd backend
npm run test:coverage
npm run build

# Frontend tests & production build
cd ../frontend
npm test
npm run build
```
