# Test Report

Generated: 2026-12-12 06:14 UTC

Reproduce with `cd server && npm run test:coverage` (type-check, then Vitest + Supertest
against PostgreSQL 16) and `cd client && npm test`.

## Backend (Vitest + Supertest against PostgreSQL 16)

```
 ✓ tests/events.test.ts (37 tests) 1389ms
 ✓ tests/bookings.test.ts (27 tests) 1146ms
 ✓ tests/no-500.test.ts (17 tests) 752ms
 ✓ tests/auth.test.ts (12 tests) 1133ms
 ✓ tests/concurrency.test.ts (2 tests) 302ms
 ✓ tests/unique-races.test.ts (3 tests) 283ms
 ✓ tests/auth-freshness.test.ts (4 tests) 205ms
 ✓ tests/clock.test.ts (2 tests) 132ms
 ✓ tests/security.test.ts (5 tests) 269ms
 ✓ tests/build-smoke.test.ts (1 test) 2003ms
 ✓ tests/seed.test.ts (5 tests) 3ms
 ✓ tests/config.test.ts (9 tests) 3ms
 Test Files  12 passed (12)
      Tests  124 passed (124)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   96.12 |    93.56 |   98.61 |   96.12 |                   
 src               |   95.36 |    94.11 |     100 |   95.36 |                   
  app.ts           |   89.18 |       75 |     100 |   89.18 | 22-24,54          
  config.ts        |     100 |      100 |     100 |     100 |                   
  errors.ts        |   94.68 |    89.28 |     100 |   94.68 | 120-124           
  validation.ts    |     100 |      100 |     100 |     100 |                   
 src/auth          |   97.22 |    91.48 |     100 |   97.22 |                   
  auth.routes.ts   |     100 |      100 |     100 |     100 |                   
  auth.service.ts  |     100 |     92.3 |     100 |     100 | 32                
  jwt.ts           |   81.81 |       80 |     100 |   81.81 | 16-17             
  middleware.ts    |   95.34 |    86.66 |     100 |   95.34 | 45-46             
  users.repo.ts    |     100 |      100 |     100 |     100 |                   
 src/bookings      |   98.68 |       95 |     100 |   98.68 |                   
  bookings.repo.ts |     100 |     90.9 |     100 |     100 | 112               
  ...ngs.routes.ts |   94.44 |    88.88 |     100 |   94.44 | 37-38             
  ...gs.service.ts |     100 |      100 |     100 |     100 |                   
 src/db            |      75 |    66.66 |     100 |      75 |                   
  migrate.ts       |      60 |       50 |     100 |      60 | 26-30,34-40       
  pool.ts          |     100 |       80 |     100 |     100 | 19                
 src/events        |   98.08 |       96 |   96.66 |   98.08 |                   
  events.repo.ts   |      96 |    91.42 |   93.75 |      96 | 82-87             
  events.routes.ts |     100 |      100 |     100 |     100 |                   
  ...ts.service.ts |     100 |    96.42 |     100 |     100 | 17                
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend (Vitest + React Testing Library)

```
 ✓ src/components/EventCard.test.tsx (4 tests) 83ms
 ✓ src/pages/error-states.test.tsx (3 tests) 226ms
 ✓ src/pages/AdminPage.test.tsx (3 tests) 566ms
 ✓ src/components/Modal.test.tsx (3 tests) 698ms
 ✓ src/components/Navbar.test.tsx (2 tests) 621ms
 ✓ src/components/BookingModal.test.tsx (5 tests) 1410ms
 ✓ src/App.test.tsx (5 tests) 2417ms
 Test Files  7 passed (7)
      Tests  25 passed (25)
```
