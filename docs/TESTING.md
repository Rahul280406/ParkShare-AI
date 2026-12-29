# Tests and results

All results below come from runs on 29 December 2026 (Node.js 22, Python 3.13, PostgreSQL 16, Chrome).

| Suite | Command | Result |
|---|---|---|
| Unit and database tests, embedded database | `npm test` | 73 passed, 1 skipped |
| Database tests, PostgreSQL 16 with PostGIS | `TEST_POSTGIS=1 TEST_DATABASE_URL=... npx vitest run tests/db` | 40 passed |
| Recommendation service | `python -m pytest` in `recommender/` | 27 passed |
| Browser tests | `npm run build`, then `npm run test:e2e` | 19 passed |

The skipped test sends simultaneous bookings and needs a real PostgreSQL server, because the embedded database has one connection. It passes on PostgreSQL 16.

Before the first browser test run `npx playwright install chromium`, or set `PW_CHANNEL=chrome` to use your installed Chrome. For the Python tests run `pip install -r requirements-dev.txt`.

## Test cases

| # | Area | Test case | Expected result | Status |
|---|---|---|---|---|
| 1 | Registration | Submit an invalid form, then a valid one | Clear errors, then a signed-in account | Pass |
| 2 | Registration | Ask for the administrator role while signing up | An ordinary account is created | Pass |
| 3 | Login | Wrong password | Refused without saying which part is wrong | Pass |
| 4 | Login | 12 guesses on one account | Blocked after 10 | Pass |
| 5 | Listings | Create, edit, hide and delete a listing with a photo | Every change appears for drivers | Pass |
| 6 | Listings | Change opening hours | New hours are saved | Pass |
| 7 | Search | Filter as a visitor and use the map | Matching list and pins | Pass |
| 8 | Search | Refuse the location permission | A message offers other ways | Pass |
| 9 | Time slots | Book outside opening hours, or partly outside | `UNAVAILABLE` | Pass |
| 10 | Time slots | Book the past, reversed times, or more than 90 days ahead | `INVALID` | Pass |
| 11 | Ranking | Compare a score with one worked out by hand | Same number | Pass |
| 12 | Ranking | Change the preference | The winner changes | Pass |
| 13 | Ranking | Missing location or price, booked or closed spaces | Left out, with the reason | Pass |
| 14 | Ranking | Same request in Python and TypeScript | Same answers | Pass |
| 15 | Booking | Valid booking | Confirmed, with the price from the database | Pass |
| 16 | Conflict | Overlap at the start, at the end, inside and around | `SLOT_TAKEN` | Pass |
| 17 | Conflict | One booking ends when the next starts | Both allowed | Pass |
| 18 | Conflict | Insert an overlap directly into the table | Refused by the constraint | Pass |
| 19 | Conflict | 60 simultaneous attempts on one slot | Exactly 1 succeeds | Pass |
| 20 | Approval | Approve one of two overlapping requests | The other is declined | Pass |
| 21 | Cancellation | Cancel early, late, and as the owner | Full, half and full refund | Pass |
| 22 | Cancellation | Cancel after the start, twice, or as a stranger | Refused | Pass |
| 23 | Reviews | Review before the booking is completed | Refused | Pass |
| 24 | Access | Open another role's pages and API | Redirected, or `403` | Pass |
| 25 | Access | Send a request from another website | `403` | Pass |
| 26 | Database security | Read other people's profile, bookings or address | No rows | Pass |
| 27 | Database security | Change your own role, status or verification | Refused | Pass |
| 28 | Database security | Edit another owner's listing | Refused | Pass |
| 29 | Database security | Send SQL inside a form field | Stored as plain text | Pass |
| 30 | Administration | Suspend a member with bookings | Bookings cancelled with a full refund | Pass |
| 31 | Interface | 31 pages at 1360, 820 and 375 pixels | No errors or sideways scrolling, and no WCAG A or AA violations found by axe | Pass |

Automatic accessibility checks find only some problems. Nobody has tested the app with a screen reader yet.

## Double-booking benchmark

`scripts/benchmark-booking.ts` sent 400 booking requests at once over 40 connections, 10 rivals for each of 40 slots, to PostgreSQL 16.

| Protection | Accepted | Refused as a conflict | Overlaps stored | Median time |
|---|---|---|---|---|
| `create_booking()` with row lock | 40 | 360 | 0 | 208 ms |
| Exclusion constraint alone | 40 | 360 | 0 | 215 ms |

Every conflict was refused. The times include waiting in the queue, because all 400 requests started together. Raw data: [booking-conflicts.json](evaluation/booking-conflicts.json).

## Recommendation compared with nearest parking

[evaluation/recommender-results.md](evaluation/recommender-results.md) has all tables, and [the report](PROJECT_REPORT.md#8-results) explains them. Run it again with `python -m evaluation.evaluate` in `recommender/`.

## Not tested

- **A live Supabase project.** No project was available. The migrations, sign-up trigger and security rules were tested on PostgreSQL 16 with a role that is not a superuser.
- **Live address search** through Nominatim, which could not be reached from the test machine. The error message and the built-in landmarks were tested. The live street map and the bundled fallback map were both checked by eye.
- **Load on the whole website**, Safari and Firefox.
