# Architecture

## The headline decision: a modular monolith, not microservices

This system deliberately ships as **one API service + one database**, partitioned internally
into three strictly-bounded modules. That is a considered trade-off, not a shortcut:

1. **Seat inventory is a transactional problem.** The core invariant — *never sell a seat
   twice* — is enforced with one ACID transaction around "check seats → decrement → write
   booking". Splitting Events and Bookings into separate services would turn that invariant
   into a distributed-systems problem (sagas, compensation, eventual consistency) with zero
   benefit at this scale.
2. **Operational simplicity.** One `docker compose up`, one deploy unit, one thing to monitor.
3. **Microservices are an org-scaling tool, not a performance tool.** This codebase keeps the
   option open: each module has its own routes → service → repository stack and modules only
   talk through service interfaces, so a module boundary *is* a future service boundary.

## How it scales anyway

| Concern | Mechanism |
|---|---|
| API throughput | JWT auth with no session store → run N replicas behind a load balancer; no sticky sessions (each request does one primary-key user lookup so role changes apply at once) |
| Overselling under concurrency | Atomic conditional `UPDATE … WHERE seats_available >= n` (row-level lock held only for the transaction); proven by a 20-parallel-bookings test |
| Search | B-tree indexes on `starts_at`, `category`, `price`; `ILIKE` on name/venue is fine at this scale — the upgrade path is `pg_trgm` or Postgres full-text search, then a search engine |
| Read load | Event listings are cacheable (CDN/Redis) since they change only on admin writes and bookings |
| Growth path | Extract `bookings` into its own service along the existing module seam; introduce an outbox/event stream for booking-confirmation side effects (email, analytics) |

## Backend layering

```
HTTP request
   │
   ▼
routes        Zod validation, auth middleware, HTTP concerns — zero business logic, zero SQL
   │
   ▼
services      Business rules: unique event code, booking/cancellation invariants, transactions
   │
   ▼
repositories  All SQL, fully parameterized; row ↔ DTO mapping
   │
   ▼
PostgreSQL    Constraints as the last line of defence (UNIQUE, CHECK ≥ 0, FKs)
```

- **Typed domain errors** (`ConflictError`, `UnauthorizedError`, …) are thrown anywhere and
  mapped to HTTP codes in one central error handler — controllers stay clean, status codes stay
  consistent (400/401/403/404/409).
- **Defence in depth:** every business rule checked in the service layer is *also* a database
  constraint (`UNIQUE event_code`, `CHECK seats_available >= 0`, `CHECK tickets >= 1`), so even
  a future code bug cannot corrupt inventory.
- **No ORM by choice:** plain SQL through `node-postgres` keeps the locking semantics visible
  and reviewable — the two queries that matter (seat claim, booking-row lock) are exactly where
  you can read them.

## The booking transaction (the heart of the system)

```sql
BEGIN;
  UPDATE events SET seats_available = seats_available - $n
   WHERE id = $1 AND starts_at > now()                  -- the database clock decides "started"
     AND seats_available >= $n;                         -- atomic claim; 0 rows ⇒ reject
  -- 0 rows? one more SELECT says why: 404, EVENT_STARTED or INSUFFICIENT_SEATS
  INSERT INTO bookings (user_id, event_id, tickets, total_price)
  SELECT $user, id, $n, price * $n FROM events WHERE id = $1;  -- NUMERIC, never a float
COMMIT;  -- any failure rolls back: seats are never lost, bookings never orphaned
```

The claim's UPDATE holds the event row lock, so the price read by the INSERT is the price the
seats were claimed at. Seat inventory (claim, release, add) lives in the `events` module; the
`bookings` module only calls it.

Cancellation mirrors it with `SELECT … FOR UPDATE` on the booking row, so two concurrent
cancels of the same booking can never both run — one waits, then fails on `ALREADY_CANCELLED`
— and seats are restored exactly once.

## Data model

```
users              events                     bookings
─────              ──────                     ────────
id (uuid)          id (uuid)                  id (uuid)
name               event_code  UNIQUE         user_id   → users
email UNIQUE       name, venue                event_id  → events
password_hash      category    CHECK enum     tickets   CHECK >= 1
role  CHECK enum   starts_at   (indexed)      total_price   -- price × tickets, captured at booking time
                   price       CHECK >= 0     status    CHECK confirmed|cancelled
                   seats_available CHECK >= 0 booked_at, cancelled_at
```

`total_price` is denormalized on purpose: the spec requires the price *at the time of booking*,
so later price changes must not rewrite booking history.

## Frontend

React 18 + Vite + TypeScript + Tailwind v4. TanStack Query owns server state: every booking,
cancellation or admin write invalidates the `events`/`bookings` caches so seat counts on screen
stay honest. Auth state lives in a context hydrated from `/api/auth/me`. One `RouteGuard`,
outside the page-transition tree, decides every redirect (signed out → `/login`, non-admin →
`/events`). A 401 on any authenticated call clears the token and signs out. Pure booking rules (`canBook`, `totalPrice`) live in
`lib/events.ts` where they are unit-testable without rendering.

## Testing strategy

| Layer | Tool | What it proves |
|---|---|---|
| API integration (124 tests) | Vitest + Supertest + real Postgres | Every endpoint, every business rule, every error code — against real constraints and transactions; bad input never yields a 500 |
| Concurrency | 20 parallel bookings vs 10 seats; 8 parallel cancels; unique-key races | The oversell guard, the cancel lock and the 409 mapping hold under real overlap. Tests hold a lock and wait for the requests to queue on it, so the race happens every run |
| Clock | API clock skewed 2 h from the database | "Has it started?" is decided by Postgres alone |
| UI (25 tests) | Vitest + React Testing Library | Booking states, stepper and live total, modal focus trap, route guard, mobile menu, admin console, error states and session expiry |
| CI | GitHub Actions + Postgres service | The suite is reproducible, not works-on-my-machine |

Integration tests run against a real database rather than mocks because the database behaviour
(unique violations, conditional updates, row locks) *is* the logic under test.
