# Test Report

Generated: 2026-12-10 20:39 UTC

## Backend (Vitest + Supertest against PostgreSQL 16)

```

      Coverage enabled with v8

 ✓ tests/bookings.test.ts (24 tests) 453ms
 ✓ tests/events.test.ts (26 tests) 501ms
 ✓ tests/auth.test.ts (11 tests) 736ms
 ✓ tests/concurrency.test.ts (1 test) 189ms

 Test Files  4 passed (4)
      Tests  62 passed (62)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |    95.4 |     89.5 |   97.95 |    95.4 |                   
 src               |   88.29 |    76.92 |    87.5 |   88.29 |                   
  app.ts           |   88.88 |      100 |     100 |   88.88 | 15,24             
  config.ts        |   83.33 |        0 |     100 |   83.33 | 9-10              
  errors.ts        |   89.06 |       90 |   85.71 |   89.06 | 18-19,70-74       
 src/auth          |   97.03 |    88.57 |     100 |   97.03 |                   
  auth.routes.ts   |   94.59 |    77.77 |     100 |   94.59 | 46-47             
  auth.service.ts  |     100 |      100 |     100 |     100 |                   
  jwt.ts           |   81.81 |       80 |     100 |   81.81 | 16-17             
  middleware.ts    |     100 |      100 |     100 |     100 |                   
  users.repo.ts    |     100 |    83.33 |     100 |     100 | 51                
 src/bookings      |   98.94 |    93.61 |     100 |   98.94 |                   
  bookings.repo.ts |     100 |    84.61 |     100 |     100 | 66,138            
  ...ngs.routes.ts |   96.22 |    91.66 |     100 |   96.22 | 56-57             
  ...gs.service.ts |     100 |      100 |     100 |     100 |                   
 src/db            |      75 |    66.66 |     100 |      75 |                   
  migrate.ts       |      60 |       50 |     100 |      60 | 26-30,34-40       
  pool.ts          |     100 |       80 |     100 |     100 | 19                
 src/events        |   99.04 |     93.1 |     100 |   99.04 |                   
  events.repo.ts   |     100 |    88.46 |     100 |     100 | 77,142,165        
  events.routes.ts |   96.87 |    93.75 |     100 |   96.87 | 48-49             
  ...ts.service.ts |     100 |      100 |     100 |     100 |                   
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend (Vitest + React Testing Library)

```
 ✓ src/components/BookingModal.test.tsx (4 tests) 228ms
 ✓ src/components/EventCard.test.tsx (4 tests) 83ms
 Test Files  2 passed (2)
      Tests  8 passed (8)
```
