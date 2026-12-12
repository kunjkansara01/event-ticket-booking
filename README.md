# 🎟️ Tixora — Event Ticket Booking System

A full-stack event ticket booking platform built test-first for the Incubyte TDD kata.
Users browse and search upcoming events, book and cancel tickets; admins manage the event
catalogue and seat inventory. **165 automated tests** (135 API integration + 30 UI),
~96% backend statement coverage, and a commit history that narrates the red–green–refactor
journey.

| | |
|---|---|
| Backend | Node.js · TypeScript · Express · PostgreSQL 16 (`node-postgres`, plain SQL) |
| Frontend | React 18 · Vite · Tailwind CSS v4 · TanStack Query · React Router |
| Auth | JWT (Bearer) · bcrypt · role-based (user / admin) |
| Tests | Vitest · Supertest · React Testing Library · GitHub Actions CI |

**Why no microservices?** Seat inventory is a transactional problem — one ACID transaction
beats a saga. The monolith is partitioned into `auth` / `events` / `bookings` modules whose
boundaries double as future service seams. Full reasoning, scaling levers and the booking
transaction are documented in [ARCHITECTURE.md](ARCHITECTURE.md).

---

## Screenshots

| Explore & search | Booking |
|---|---|
| ![Events dashboard](docs/screenshots/02-events-dashboard.png) | ![Booking modal](docs/screenshots/05-booking-modal.png) |
| ![Search](docs/screenshots/03-search.png) | ![My bookings](docs/screenshots/07-my-bookings.png) |

| Admin console | Mobile |
|---|---|
| ![Admin console](docs/screenshots/08-admin-console.png) | ![Mobile](docs/screenshots/10-mobile-events.png) |

More in [`docs/screenshots/`](docs/screenshots).

---

## Running locally

Prerequisites: **Node 20+** and **Docker** (or any PostgreSQL 16 you point `DATABASE_URL` at).

### 1. Database

```bash
docker compose up -d        # PostgreSQL 16 on localhost:5432 (postgres/postgres, db: tickets)
docker compose exec db psql -U postgres -c "CREATE DATABASE tickets_test;"
```

The second command creates the test database (only needed to run the test suite).

### 2. Backend

```bash
cd server
cp .env.example .env        # defaults match docker-compose
npm install
npm run seed                # migrates + seeds demo users and events (idempotent)
npm run dev                 # API on http://localhost:3000
```

For a production build: `npm run build && npm start` (serves `dist/`, migrations included).

#### Environment variables

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` / `TEST_DATABASE_URL` | see `.env.example` | App and test databases |
| `JWT_SECRET` | dev-only fallback | **Required** outside development/test: at least 32 characters and not the `.env.example` placeholder, or the server refuses to start |
| `NODE_ENV` | unset = development | `test` and `development` allow the dev secret; anything else is treated as production |
| `PORT` | `3000` | |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowlist of browser origins |
| `AUTH_RATE_LIMIT` | `20` | Failed `/api/auth` attempts per IP per 15 minutes |
| `TRUST_PROXY` | unset | Set (e.g. `1`) behind a reverse proxy so rate limiting sees client IPs |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | unset | Required for `npm run seed` in production (12+ characters); there it creates only this admin, never the demo accounts |

### 3. Frontend

```bash
cd client
npm install
npm run dev                 # SPA on http://localhost:5173 (proxies /api to :3000)
```

### Demo accounts (created by the seed, development only)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| User | `demo@example.com` | `Demo@12345` |

### Running the tests

```bash
cd server && npm test            # type-check + 135 API integration tests (needs tickets_test DB)
cd server && npm run test:coverage
cd client && npm test            # 30 component and page tests
```

The committed results are in [docs/test-report.md](docs/test-report.md).

---

## API overview

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create account (role: user) |
| POST | `/api/auth/login` | — | Log in, returns JWT |
| GET | `/api/auth/me` | 🔒 | Current user |
| GET | `/api/events` | 🔒 | Upcoming events, soonest first; admins may add `?includePast=true` |
| GET | `/api/events/search` | 🔒 | Filter by `name`, `venue`, `category`, `dateFrom`, `dateTo`, `priceMin`, `priceMax`; `limit` 1–100 (default 100) |
| POST | `/api/events` | 🔒 admin | Create event (unique `eventCode`, start time in the future) |
| PUT | `/api/events/:id` | 🔒 admin | Update event details (not seats: use add-seats) |
| DELETE | `/api/events/:id` | 🔒 admin | Delete event (refused while it has confirmed bookings) |
| POST | `/api/events/:id/book` | 🔒 | Book `{ "tickets": n }` — atomic seat claim |
| POST | `/api/events/:id/add-seats` | 🔒 admin | Add `{ "seats": n }` |
| GET | `/api/bookings/me` | 🔒 | My bookings with event details |
| POST | `/api/bookings/:id/cancel` | 🔒 | Cancel own booking before the event starts |

Business rules enforced (and tested): unique event codes; whole-number ticket counts
`1 ≤ n ≤ seats available`; no booking or cancelling once an event has started; price captured
at booking time; owner-only, once-only cancellation that returns seats to the pool; no
overselling under concurrent requests (see the concurrency test). "Has the event started?" is
always answered by the database clock.

Security: bad input is a 4xx, never a 500 (a table-driven test checks this). Roles are read from
the database on every request, so demoting or deleting a user takes effect at once. Login does
not reveal whether an email is registered: unknown emails cost the same bcrypt time as wrong
passwords. Registration does say an email is taken, which is the usual trade-off for a sign-up
form, and the auth rate limit bounds probing. The API also sends helmet headers and has a CORS
allowlist.

---

## My AI Usage

**Tool used:** Claude (Anthropic) — via the Claude app's agent capabilities.

**How I used it:**

- I provided the assessment PDF and asked Claude to propose an architecture and delivery plan.
  I made the stack decisions (Node/TypeScript/Express over NestJS, PostgreSQL via Docker) from
  the options it laid out, and chose its recommendation of a modular monolith over
  microservices after reviewing the trade-offs.
- Claude worked test-first throughout: it wrote failing specs for each module (auth, events,
  bookings, UI components), I reviewed the test cases against the assessment's business rules,
  and then it implemented until green, with refactor steps committed separately. The
  red–green–refactor sequence is visible in the commit history.
- Claude generated the Express/React boilerplate, the SQL schema and the Tailwind UI, debugged
  failing builds (Tailwind v4 `@utility` migration, strict TypeScript issues), produced the
  seed data, drove a headless Chrome pass through every user flow to verify the app end to end,
  and captured the screenshots in this README.
- Every commit where Claude contributed carries the `Co-authored-by` trailer, as required.
- The complete, unedited conversation history is in the [`prompts/`](prompts) folder.

**Reflection:**

<!-- ✍️ REPLACE THIS COMMENT: write 3–6 sentences in your own words about how AI affected
your workflow — what it accelerated, where you had to intervene or correct it, what you
learned, and how you validated its output. Interviewers will ask about this section. -->

---

## Project structure

```
├── server/            Express + TypeScript API
│   ├── src/
│   │   ├── auth/      registration, login, JWT, middleware
│   │   ├── events/    CRUD, search, seat management
│   │   ├── bookings/  transactional booking & cancellation
│   │   ├── db/        pool, plain-SQL migrations, seed
│   │   └── errors.ts  typed domain errors → HTTP mapping
│   └── tests/         135 integration specs (incl. concurrency and races)
├── client/            React SPA (Vite + Tailwind v4 + TanStack Query)
├── docs/              screenshots, test report
├── prompts/           full AI chat history (assessment requirement)
└── ARCHITECTURE.md    design decisions & scaling strategy
```
