# StageDoor — Event Ticket Booking System

A full-stack app where users search upcoming events, book and cancel tickets, and admins manage events and seat inventory.

| Layer | Technology |
|---|---|
| Backend | Node.js, TypeScript, Express 5, Zod, JWT, bcrypt |
| Database | SQLite file (built-in `node:sqlite`) with SQL migrations |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router |
| Tests | Vitest + Supertest (API), Playwright (browser) |

## Screenshots

### Events dashboard
![Events dashboard](docs/screenshots/events-dashboard.png)

### My Bookings
![My Bookings](docs/screenshots/my-bookings.png)

### Admin
![Admin interface](docs/screenshots/admin.png)

<details><summary>Phone layout</summary>

<img src="docs/screenshots/mobile-events.png" alt="Events on a phone" width="320">
</details>

## Prerequisites

- **Node.js 24 LTS** (22.13 or newer also works) with npm
- Git, to view the commit history

No separate database server is needed.

## Quick start

```bash
npm install
npm run setup          # creates .env with a random secret, migrates, seeds demo events
npm run create-admin   # asks for email, password and name
npm run dev            # API on :3001, web app on :5173
```

Open **http://localhost:5173**. Stop with `Ctrl+C`.

**Windows PowerShell:** if you see "running scripts is disabled", type `npm.cmd` instead of `npm` (for example `npm.cmd run dev`).

On Node 22 you may see `ExperimentalWarning: SQLite is an experimental feature`. It is harmless.

## Configuration

`npm run setup` creates `.env` from `.env.example`. Variables already set in the shell take priority.

| Variable | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | none (required, 32+ characters) | Signs login tokens |
| `PORT` | `3001` | API port (the Vite proxy follows it) |
| `DATABASE_FILE` | `./data/tickets.db` | SQLite file |

`.env` and database files are ignored by Git.

## Database, admin and demo data

| Command | Effect |
|---|---|
| `npm run migrate` | Applies new files in `migrations/` (the server also does this on start) |
| `npm run seed` | Adds missing demo events. Safe to repeat. Past demo events with no bookings are moved into the future |
| `npm run create-admin` | Creates an admin interactively. If the email already exists, that account is promoted and keeps its password |
| `npm run create-admin -- admin@example.com "a-strong-password" "Admin"` | Same, without prompts |

Public registration always creates a regular user. To start over, stop the app, delete the `data/` folder and run `npm run setup` again.

## Running backend and frontend

| Mode | Command | URL |
|---|---|---|
| Both, with reload | `npm run dev` | http://localhost:5173 |
| Backend only | `npm run dev:api` | http://localhost:3001/api |
| Frontend only | `npm run dev:web` | http://localhost:5173 |
| Production build | `npm run build` then `npm start` | http://localhost:3001 |

## Tests

```bash
npm test                          # API integration tests
npm run test:coverage             # with coverage
npm run typecheck                 # server, tests and web
npx playwright install chromium   # once, before the first browser test
npm run test:e2e                  # builds, then runs the browser tests on port 3100
```

Every API test uses its own temporary SQLite file; browser tests use `data/e2e.db`. Your normal database is not touched.

Results are in [docs/test-report.md](docs/test-report.md); the Red–Green runs are in [docs/tdd-log.md](docs/tdd-log.md).

## REST API

All `/api/events` and `/api/bookings` endpoints need `Authorization: Bearer <token>`.

| Method | Endpoint | Body | Success |
|---|---|---|---|
| POST | `/api/auth/register` | `name`, `email`, `password` (8–72 bytes) | 201 `{token, user}` |
| POST | `/api/auth/login` | `email`, `password` | 200 `{token, user}` |
| GET | `/api/events` | | upcoming events |
| GET | `/api/events/search` | query parameters below | matching upcoming events |
| POST | `/api/events` (admin) | `code`, `name`, `venue`, `category`, `startsAt`, `priceMinor`, `availableSeats` | 201 |
| PUT | `/api/events/:id` (admin) | all of the above **except** `availableSeats` | 200 |
| DELETE | `/api/events/:id` (admin) | | 204 |
| POST | `/api/events/:id/book` | `{"tickets": 2}` | 201 `{booking}` |
| POST | `/api/events/:id/add-seats` (admin) | `{"seats": 50}` | 200 `{event}` |
| GET | `/api/bookings/me` | | own bookings |
| POST | `/api/bookings/:id/cancel` | | 200 `{booking}` |

**Search parameters** (all optional, combined with AND): `name` and `venue` (partial, case-insensitive), `category` (exact, case-insensitive), `from` and `to` (inclusive; `YYYY-MM-DD` is read as a UTC day, or send a full ISO date-time), `minPriceMinor` and `maxPriceMinor` (inclusive).

**Errors** look like `{"error": {"message": "...", "details": [...]}}`:
400 invalid input · 401 missing or bad token · 403 not allowed · 404 not found · 409 conflict (duplicate code or email, not enough seats, event started, already cancelled).

## Business rules and design decisions

- **Money** is stored as integer paise (`priceMinor`). A booking stores the unit price and total at the time of booking, so later price changes do not affect it. The web app shows rupees.
- **No overselling:** availability check, seat deduction and booking insert run in one `BEGIN IMMEDIATE` transaction, and the database has `CHECK (available_seats >= 0)`. Tested with parallel HTTP requests and with four separate processes sharing one database file.
- **Cancellation:** owner only, before the event starts. The status change and seat restore share one transaction, so seats are restored once.
- **Event codes** are unique in the database, ignoring case, and stored in upper case.
- **Seats** change only through booking, cancellation and `add-seats`. `PUT` rejects `availableSeats` so a stale edit form cannot undo bookings.
- **Deleting an event** is a soft delete (`deleted_at`). It disappears from listings and cannot be booked or edited, and booking history is kept. If the event had not started, its confirmed bookings are marked cancelled; if it had started, they stay confirmed. The code of a deleted event stays reserved.
- **Started events** are not returned by the listing or search, so they also leave the admin list. A card that is already on screen is disabled once its start time passes.
- **Times** are stored in UTC and shown in the browser's timezone.

## Limitations

This is built to run locally. Before a public deployment it would need HTTPS, rate limiting on login and registration, and a review of token storage (the web app keeps the 2-hour JWT in `localStorage`). There is no payment processing.

## Project layout

```
server/       Express API (auth, events, search, bookings)
migrations/   SQL schema
scripts/      setup, migrate, seed, create-admin
web/src/      React single-page app
tests/        API integration tests
e2e/          Playwright browser tests
docs/         screenshots, test report, TDD log
```
