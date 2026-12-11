# Test report

Run on 11 December 2026, Linux, Node.js 24.24.0, from a fresh clone of the repository.
Not run on Windows or macOS.

| Command | Result |
|---|---|
| `npm ci` (npm 11) | Passed, 0 vulnerabilities reported |
| `npm run setup` | Passed: 3 migrations applied, 6 demo events added |
| `npm run test:coverage` | **82 passed, 0 failed** (6 files) |
| `npm run build` (includes type check) | Passed |
| `npm run test:e2e` (Chromium) | **3 passed, 0 failed** |
| `npm run dev` | Web app returned 200; proxied API returned 401 without a token, as expected |
| `npm run create-admin` (interactive terminal) | Passed, password not echoed |

## Browser flows covered

1. Register, log out, log in, combined search, sold-out button disabled, book, availability refresh, My Bookings, cancel, seats restored.
2. Admin: create, duplicate-code error, edit, add seats, delete.
3. Wrong-password error and no horizontal scrolling at 360 px width.

The "started event" button state in the browser has no automated test; the server-side rejection is tested.

## Coverage (API tests only)

`index.ts` and `config.ts` show 0% because only the running server uses them (the browser tests do, but are not measured). Files at 100% are omitted from the table. Frontend coverage was not measured.

```
 % Coverage report from v8
----------------|---------|----------|---------|---------|-------------------
File            | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
----------------|---------|----------|---------|---------|-------------------
All files       |   89.69 |    74.73 |   92.64 |   91.26 |                   
 app.ts         |   83.33 |        0 |   33.33 |   83.33 | 14,24             
 auth.ts        |   96.77 |       90 |     100 |     100 | 53                
 config.ts      |       0 |        0 |       0 |       0 | 5-6               
 db.ts          |   93.75 |       50 |     100 |     100 | 33-43             
 errors.ts      |   94.11 |       75 |     100 |     100 | 11,22-24          
 events.ts      |   96.36 |       75 |     100 |   96.29 | 40,114            
 index.ts       |       0 |        0 |       0 |       0 | 8-27              
----------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 89.69% ( 235/262 )
Branches     : 74.73% ( 71/95 )
Functions    : 92.64% ( 63/68 )
Lines        : 91.26% ( 209/229 )
================================================================================
```

## All API tests

```
 ✓ tests/booking.test.ts > booking tickets > records the booking and deducts seats
 ✓ tests/booking.test.ts > booking tickets > keeps the total when the event price later changes
 ✓ tests/booking.test.ts > booking tickets > rejects invalid quantity {"tickets":0} without changing inventory
 ✓ tests/booking.test.ts > booking tickets > rejects invalid quantity {"tickets":-1} without changing inventory
 ✓ tests/booking.test.ts > booking tickets > rejects invalid quantity {"tickets":1.5} without changing inventory
 ✓ tests/booking.test.ts > booking tickets > rejects invalid quantity {"tickets":"2"} without changing inventory
 ✓ tests/booking.test.ts > booking tickets > rejects invalid quantity {"tickets":null} without changing inventory
 ✓ tests/booking.test.ts > booking tickets > rejects invalid quantity {} without changing inventory
 ✓ tests/booking.test.ts > booking tickets > rejects more tickets than are available
 ✓ tests/booking.test.ts > booking tickets > rejects booking at or after the start time (now = 2030-06-15T18:30:00.000Z)
 ✓ tests/booking.test.ts > booking tickets > rejects booking at or after the start time (now = 2030-06-16T00:00:00.000Z)
 ✓ tests/booking.test.ts > booking tickets > returns 404 for unknown or deleted events
 ✓ tests/booking.test.ts > concurrency > never oversells when many HTTP requests arrive together
 ✓ tests/booking.test.ts > concurrency > never oversells across separate processes sharing the database file
 ✓ tests/events.test.ts > admin permissions > forbids regular users from changing events
 ✓ tests/events.test.ts > creating and listing > creates an event with a unique ID
 ✓ tests/events.test.ts > creating and listing > lists only upcoming events, soonest first
 ✓ tests/events.test.ts > creating and listing > rejects empty name
 ✓ tests/events.test.ts > creating and listing > rejects fractional price
 ✓ tests/events.test.ts > creating and listing > rejects negative price
 ✓ tests/events.test.ts > creating and listing > rejects negative seats
 ✓ tests/events.test.ts > creating and listing > rejects date without a timezone
 ✓ tests/events.test.ts > creating and listing > rejects unknown field
 ✓ tests/events.test.ts > event codes > returns 409 when creating a duplicate code (case-insensitive)
 ✓ tests/events.test.ts > event codes > returns 409 when updating to another event's code
 ✓ tests/events.test.ts > event codes > is enforced by the database itself
 ✓ tests/events.test.ts > updating, deleting and adding seats > updates details but never overwrites seat inventory
 ✓ tests/events.test.ts > updating, deleting and adding seats > deletes an event so it is no longer listed or editable
 ✓ tests/events.test.ts > updating, deleting and adding seats > adds seats
 ✓ tests/events.test.ts > updating, deleting and adding seats > rejects adding 0 seats
 ✓ tests/events.test.ts > updating, deleting and adding seats > rejects adding -5 seats
 ✓ tests/events.test.ts > updating, deleting and adding seats > rejects adding 1.5 seats
 ✓ tests/events.test.ts > updating, deleting and adding seats > rejects adding "10" seats
 ✓ tests/events.test.ts > updating, deleting and adding seats > rejects adding null seats
 ✓ tests/events.test.ts > updating, deleting and adding seats > returns 404 for an unknown event and 400 for a malformed ID
 ✓ tests/search.test.ts > search > returns all upcoming events when there are no filters
 ✓ tests/search.test.ts > search > matches name and venue partially and case-insensitively
 ✓ tests/search.test.ts > search > matches category exactly, ignoring case
 ✓ tests/search.test.ts > search > treats LIKE wildcards as literal text
 ✓ tests/search.test.ts > search > filters by an inclusive date range
 ✓ tests/search.test.ts > search > filters by an inclusive price range in minor units
 ✓ tests/search.test.ts > search > combines every filter
 ✓ tests/search.test.ts > search > ignores blank parameters
 ✓ tests/search.test.ts > search > rejects invalid query {"from":"yesterday"}
 ✓ tests/search.test.ts > search > rejects invalid query {"from":"2030-02-30"}
 ✓ tests/search.test.ts > search > rejects invalid query {"minPriceMinor":"cheap"}
 ✓ tests/search.test.ts > search > rejects invalid query {"minPriceMinor":"-1"}
 ✓ tests/search.test.ts > search > rejects invalid query {"from":"2030-05-01","to":"2030-04-01"}
 ✓ tests/search.test.ts > search > rejects invalid query {"minPriceMinor":"200","maxPriceMinor":"100"}
 ✓ tests/search.test.ts > search > rejects invalid query {"colour":"red"}
 ✓ tests/cancellation.test.ts > my bookings > lists only the caller's bookings with event details
 ✓ tests/cancellation.test.ts > cancellation > marks the booking cancelled and restores the seats
 ✓ tests/cancellation.test.ts > cancellation > forbids cancelling someone else's booking, admins included
 ✓ tests/cancellation.test.ts > cancellation > restores seats only once when repeated
 ✓ tests/cancellation.test.ts > cancellation > restores seats only once when requests are concurrent
 ✓ tests/cancellation.test.ts > cancellation > rejects cancellation once the event has started
 ✓ tests/cancellation.test.ts > cancellation > returns 404 for an unknown booking and 400 for a malformed ID
 ✓ tests/cancellation.test.ts > deleting an event with bookings > keeps the history and cancels bookings for an event that has not started
 ✓ tests/cancellation.test.ts > deleting an event with bookings > leaves bookings confirmed when the event had already started
 ✓ tests/auth.test.ts > registration > creates a regular user and returns a token without the password
 ✓ tests/auth.test.ts > registration > stores a bcrypt hash instead of the password
 ✓ tests/auth.test.ts > registration > ignores any role sent by the client
 ✓ tests/auth.test.ts > registration > rejects a duplicate email regardless of case
 ✓ tests/auth.test.ts > registration > rejects missing name with 400
 ✓ tests/auth.test.ts > registration > rejects bad email with 400
 ✓ tests/auth.test.ts > registration > rejects short password with 400
 ✓ tests/auth.test.ts > registration > rejects password longer than bcrypt can hash with 400
 ✓ tests/auth.test.ts > registration > rejects malformed JSON with 400
 ✓ tests/auth.test.ts > login > returns a signed JWT for correct credentials
 ✓ tests/auth.test.ts > login > gives the same 401 for a wrong password and an unknown email
 ✓ tests/auth.test.ts > protected endpoints > get /api/events requires a token
 ✓ tests/auth.test.ts > protected endpoints > get /api/events/search requires a token
 ✓ tests/auth.test.ts > protected endpoints > post /api/events requires a token
 ✓ tests/auth.test.ts > protected endpoints > put /api/events/1 requires a token
 ✓ tests/auth.test.ts > protected endpoints > delete /api/events/1 requires a token
 ✓ tests/auth.test.ts > protected endpoints > post /api/events/1/book requires a token
 ✓ tests/auth.test.ts > protected endpoints > post /api/events/1/add-seats requires a token
 ✓ tests/auth.test.ts > protected endpoints > get /api/bookings/me requires a token
 ✓ tests/auth.test.ts > protected endpoints > post /api/bookings/1/cancel requires a token
 ✓ tests/auth.test.ts > protected endpoints > rejects a token signed with another secret
 ✓ tests/auth.test.ts > protected endpoints > rejects an expired token
 ✓ tests/seed.test.ts > can be run repeatedly without duplicating events, and revives stale ones
```
