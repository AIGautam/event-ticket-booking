# TDD log

Each backend feature was committed twice: failing tests (red), then the implementation (green). `git log --reverse --oneline` shows the order.
The outputs below are from the actual red runs, before each implementation.

Not developed test-first: project scaffold, seed and admin scripts (the seed test was written with the code), the React app and the browser tests.

## Authentication (404 instead of the expected status; no users table)

```
      1       Tests  21 failed | 1 passed (22)
      1  Test Files  1 failed (1)
      1 AssertionError: expected 404 to be 200 // Object.is equality
      2 AssertionError: expected 404 to be 201 // Object.is equality
      1 AssertionError: expected 404 to be 400 // Object.is equality
      4 AssertionError: expected 404 to be 401 // Object.is equality
      1 AssertionError: expected 404 to be 409 // Object.is equality
      1 Error: no such table: users
```

## Event management (routes missing)

```
      1       Tests  21 failed (21)
      1  Test Files  1 failed (1)
      1 AssertionError: expected 404 to be 200 // Object.is equality
      1 AssertionError: expected 404 to be 201 // Object.is equality
      2 AssertionError: expected 404 to be 400 // Object.is equality
      1 AssertionError: expected 404 to be 409 // Object.is equality
      1 AssertionError: expected [Function] to throw error matching /UNIQUE/ but got 'no such table: events'
```

## Search (endpoint missing)

```
      1       Tests  15 failed (15)
      1  Test Files  1 failed (1)
      8 AssertionError: expected 404 to be 200 // Object.is equality
      1 AssertionError: expected 404 to be 400 // Object.is equality
```

## Booking and concurrency (bookTickets stub, no bookings table)

```
      1       Tests  13 failed | 1 passed (14)
      1  Test Files  1 failed (1)
      1 AssertionError: expected 404 to be 201 // Object.is equality
      1 AssertionError: expected 404 to be 400 // Object.is equality
      2 AssertionError: expected 404 to be 409 // Object.is equality
      1 AssertionError: expected [] to have a length of 10 but got +0
      1 Error: Command failed: /opt/node22/bin/node --import tsx tests/concurrent-booker.ts /tmp/tickets-dh4Qb3/test.db 1 2 1796922175599
      1 Error: bookTickets is not implemented
      1 Error: no such table: bookings
```

## History, cancellation and deletion (routes missing)

```
      1       Tests  9 failed (9)
      1  Test Files  1 failed (1)
      2 AssertionError: expected 404 to be 200 // Object.is equality
      1 AssertionError: expected 404 to be 400 // Object.is equality
      1 AssertionError: expected 404 to be 403 // Object.is equality
      2 AssertionError: expected 404 to be 409 // Object.is equality
      1 AssertionError: expected [] to have a length of 1 but got +0
```
