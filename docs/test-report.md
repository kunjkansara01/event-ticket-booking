# Test Report

Generated: 2026-12-12 09:34 UTC

Reproduce with `cd server && npm run test:coverage` (type-check, then Vitest + Supertest
against PostgreSQL 16) and `cd client && npm test`.

## Backend (Vitest + Supertest against PostgreSQL 16)

```
 ✓ tests/events.test.ts (37 tests) 1511ms
 ✓ tests/bookings.test.ts (27 tests) 1380ms
 ✓ tests/no-500.test.ts (22 tests) 1055ms
 ✓ tests/auth.test.ts (12 tests) 1138ms
 ✓ tests/concurrency.test.ts (2 tests) 291ms
 ✓ tests/unique-races.test.ts (3 tests) 312ms
 ✓ tests/auth-freshness.test.ts (4 tests) 211ms
 ✓ tests/polish.test.ts (6 tests) 332ms
 ✓ tests/clock.test.ts (2 tests) 136ms
 ✓ tests/security.test.ts (5 tests) 262ms
 ✓ tests/build-smoke.test.ts (1 test) 1909ms
 ✓ tests/seed.test.ts (5 tests) 3ms
 ✓ tests/config.test.ts (9 tests) 3ms
 Test Files  13 passed (13)
      Tests  135 passed (135)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   96.18 |     94.6 |   98.61 |   96.18 |                   
 src               |   95.38 |    94.28 |     100 |   95.38 |                   
  app.ts           |   89.18 |       75 |     100 |   89.18 | 22-24,54          
  config.ts        |     100 |      100 |     100 |     100 |                   
  errors.ts        |   94.73 |       90 |     100 |   94.73 | 123-127           
  validation.ts    |     100 |      100 |     100 |     100 |                   
 src/auth          |   97.41 |    94.23 |     100 |   97.41 |                   
  auth.routes.ts   |     100 |      100 |     100 |     100 |                   
  auth.service.ts  |     100 |      100 |     100 |     100 |                   
  jwt.ts           |   86.66 |    83.33 |     100 |   86.66 | 22-23             
  middleware.ts    |   95.34 |     87.5 |     100 |   95.34 | 45-46             
  users.repo.ts    |     100 |      100 |     100 |     100 |                   
 src/bookings      |   98.68 |       95 |     100 |   98.68 |                   
  bookings.repo.ts |     100 |     90.9 |     100 |     100 | 112               
  ...ngs.routes.ts |   94.44 |    88.88 |     100 |   94.44 | 37-38             
  ...gs.service.ts |     100 |      100 |     100 |     100 |                   
 src/db            |   76.47 |       75 |     100 |   76.47 |                   
  migrate.ts       |      60 |       60 |     100 |      60 | 26-30,34-40       
  pool.ts          |     100 |    85.71 |     100 |     100 | 26                
 src/events        |   98.08 |    97.11 |   96.66 |   98.08 |                   
  events.repo.ts   |      96 |    91.66 |   93.75 |      96 | 82-87             
  events.routes.ts |     100 |      100 |     100 |     100 |                   
  ...ts.service.ts |     100 |      100 |     100 |     100 |                   
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend (Vitest + React Testing Library)

```
 ✓ src/lib/format.test.ts (1 test) 6ms
 ✓ src/components/EventCard.test.tsx (4 tests) 92ms
 ✓ src/pages/error-states.test.tsx (3 tests) 194ms
 ✓ src/pages/AdminPage.test.tsx (3 tests) 511ms
 ✓ src/components/Modal.test.tsx (3 tests) 701ms
 ✓ src/components/Navbar.test.tsx (2 tests) 590ms
 ✓ src/components/BookingModal.test.tsx (5 tests) 1472ms
 ✓ src/pages/EventsPage.test.tsx (4 tests) 1654ms
 ✓ src/App.test.tsx (5 tests) 2456ms
 Test Files  9 passed (9)
      Tests  30 passed (30)
```
