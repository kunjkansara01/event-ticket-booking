# Test Report

Generated: 2026-12-12 06:18 UTC

Reproduce with `cd server && npm run test:coverage` (type-check, then Vitest + Supertest
against PostgreSQL 16) and `cd client && npm test`.

## Backend (Vitest + Supertest against PostgreSQL 16)

```
 ✓ tests/events.test.ts (37 tests) 2598ms
 ✓ tests/bookings.test.ts (27 tests) 1954ms
 ✓ tests/no-500.test.ts (17 tests) 1212ms
 ✓ tests/auth.test.ts (12 tests) 1345ms
 ✓ tests/concurrency.test.ts (2 tests) 442ms
 ✓ tests/unique-races.test.ts (3 tests) 398ms
 ✓ tests/auth-freshness.test.ts (4 tests) 358ms
 ✓ tests/polish.test.ts (6 tests) 417ms
 ✓ tests/clock.test.ts (2 tests) 188ms
 ✓ tests/security.test.ts (5 tests) 323ms
 ✓ tests/build-smoke.test.ts (1 test) 2578ms
 ✓ tests/seed.test.ts (5 tests) 5ms
 ✓ tests/config.test.ts (9 tests) 7ms
 Test Files  13 passed (13)
      Tests  130 passed (130)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   96.18 |    93.72 |   98.61 |   96.18 |                   
 src               |   95.36 |     94.2 |     100 |   95.36 |                   
  app.ts           |   89.18 |       75 |     100 |   89.18 | 22-24,54          
  config.ts        |     100 |      100 |     100 |     100 |                   
  errors.ts        |   94.68 |    89.65 |     100 |   94.68 | 120-124           
  validation.ts    |     100 |      100 |     100 |     100 |                   
 src/auth          |   97.41 |       92 |     100 |   97.41 |                   
  auth.routes.ts   |     100 |      100 |     100 |     100 |                   
  auth.service.ts  |     100 |     92.3 |     100 |     100 | 32                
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
 src/events        |   98.08 |       96 |   96.66 |   98.08 |                   
  events.repo.ts   |      96 |    91.42 |   93.75 |      96 | 82-87             
  events.routes.ts |     100 |      100 |     100 |     100 |                   
  ...ts.service.ts |     100 |    96.42 |     100 |     100 | 17                
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend (Vitest + React Testing Library)

```
 ✓ src/lib/format.test.ts (1 test) 5ms
 ✓ src/components/EventCard.test.tsx (4 tests) 105ms
 ✓ src/pages/error-states.test.tsx (3 tests) 244ms
 ✓ src/pages/AdminPage.test.tsx (3 tests) 602ms
 ✓ src/components/Modal.test.tsx (3 tests) 756ms
 ✓ src/components/Navbar.test.tsx (2 tests) 622ms
 ✓ src/components/BookingModal.test.tsx (5 tests) 1502ms
 ✓ src/App.test.tsx (5 tests) 2453ms
 Test Files  8 passed (8)
      Tests  26 passed (26)
```
