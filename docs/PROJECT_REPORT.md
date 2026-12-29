# ParkShare AI: project report

Computer Science and Engineering, 5th-semester mini-project

> Before you submit: add your name, register number, guide, college and any certificate pages your college requires.

## Abstract

Drivers in Bengaluru look for parking while driveways, apartment bays and office basements nearby stand empty. ParkShare AI is a web app that connects the two. Owners list a space with prices and opening hours. Drivers search near a destination, receive ranked suggestions with reasons, and book.

The work has two technical centres. The first is a transparent recommendation method that combines distance, price, time fit and quality. The second is a booking engine in which the database itself prevents double bookings. In a test with 400 simultaneous requests for 40 slots, exactly 40 bookings were accepted and no overlap was stored. In a simulation of 1,000 trips, the closest space was unusable at the requested time in 43% of the compared trips, while every ParkShare suggestion was usable.

## 1. Introduction

### Problem

Private parking is often empty at the hours when others need it. An owner has no simple way to offer it, and a driver has no way to see whether it is free, what it costs or whether it is safe.

### Objectives

1. Let owners list a private space with prices, photos and weekly opening hours.
2. Let drivers find a space that is free for their complete time, near their destination.
3. Rank the choices with a method that can be explained and adjusted.
4. Make double bookings impossible, even when requests arrive together.
5. Protect accounts and exact addresses on the server and in the database.
6. Measure the result with real test runs.

### Scope

The first version covers Bengaluru. Payment is simulated. The listings, members and bookings in the demo are invented and labelled. The recommendation method is a weighted formula and not a trained model.

## 2. Background

Shoup studied how drivers circle for cheap kerb parking and add traffic while doing so [1]. Sharing private spaces addresses the same shortage by using places that already exist.

Choosing a space means balancing criteria that conflict: the closest may be expensive, and the cheapest may be far or unsafe. Simple additive weighting is a well-known method for such decisions [2]. Each criterion is scaled to a common range, multiplied by a weight and added. It needs no training data and each part of a score can be shown to the user. That suits a new marketplace, which has no history to learn from.

Preventing double bookings is a concurrency problem. If an app checks for a conflict and then inserts, two requests can both pass the check. PostgreSQL offers row locks and exclusion constraints to prevent this [3].

## 3. Requirements

| Role | Main functions |
|---|---|
| Visitor | Search, filter, map, space details, contact support |
| Driver | Recommendations, booking, cancellation, saved spaces, reviews, reports, preferences |
| Owner | Listings, photos, opening hours, prices, approval of requests, earnings, verification |
| Administrator | Members, listings, bookings, verification, reports, statistics |

Other requirements were a layout for phones and computers, accessible contrast, clear errors, free and open-source tools, and a demo that runs without accounts or keys.

## 4. Design

### Architecture

![Architecture](diagrams/architecture.png)

The browser talks only to the Next.js server. The server opens each database transaction as the signed-in user, so PostgreSQL checks every row again. The Python service only ranks: it receives the nearby spaces and returns scores. If it is unreachable, the server uses a built-in copy of the formula, and a test compares both copies.

### Database

![ER diagram](diagrams/er.png)

The schema has ten tables. The exact address has its own table, so a public query cannot return it by mistake. A booking copies the price at booking time, so a later price change does not alter it.

### Use cases

![Use cases](diagrams/use-case.png)

### Data flow

![Data flow level 0](diagrams/dfd-0.png)

![Data flow level 1](diagrams/dfd-1.png)

## 5. Recommendation method

First, spaces that cannot be used are removed: incomplete data, wrong vehicle, closed, already booked, too far or over the budget. Each remaining space gets four values from 0 to 100.

| Criterion | Calculation | Default weight |
|---|---|---|
| Distance (D) | 100 × (1 − distance ÷ maximum distance) | 0.35 |
| Price (P) | 100 × (1 − hourly price ÷ price limit), after the daily cap | 0.30 |
| Availability (A) | 60, plus up to 40 for spare time before and after | 0.20 |
| Quality (Q) | 45% security, 25% rating, 15% covered, 15% verified owner | 0.15 |

**Score = 0.35 D + 0.30 P + 0.20 A + 0.15 Q**

Three details matter:

- **Few reviews count less.** The rating is averaged with five neutral reviews of 3.5, so a single perfect review does not beat many good ones.
- **Distances are straight lines**, calculated with the haversine formula and labelled that way. They are not driving distances.
- **Preferences change the weights.** "Nearest" gives distance 0.60, "Lowest price" gives price 0.70 and "Better security" gives quality 0.50. Drivers can also set their own.

An example from the running app: a covered bay 150 m away at ₹40 an hour has D = 97, P = 66.7, A = 80 and Q = 86.7. Its score is 33.9 + 20.0 + 16.0 + 13.0 = 82.9.

## 6. Booking engine

Two bookings overlap when the new start is before the existing end and the new end is after the existing start. Three layers prevent it:

1. Search shows only spaces that are free for the whole time.
2. `create_booking()` locks the space's row and checks hours, vehicle, price and conflicts.
3. The exclusion constraint `bookings_no_overlap` makes PostgreSQL refuse an overlapping row, whichever code sends it.

![Two drivers book the same time](diagrams/booking-sequence.png)

Owners may approve requests by hand. Approving one declines the others that overlap it. Cancelling is free until two hours before the start and refunds half after that. If the owner or an administrator cancels, the refund is full.

## 7. Implementation

### Tools

| Part | Tools |
|---|---|
| Interface | Next.js, React, TypeScript, Tailwind CSS, Framer Motion, MapLibre |
| Forms | React Hook Form, Zod |
| Recommendation | Python, FastAPI |
| Data | PostgreSQL through Supabase, or embedded with PGlite for the demo |
| Tests | Vitest, pytest, Playwright, axe |

### Security

| Risk | Protection |
|---|---|
| Stolen passwords | Hashed by Supabase, or with scrypt in demo mode; login attempts limited |
| Access to another role | Role checks on every page and API route |
| Access to another person's data | Row level security on every table |
| Changing a booking or role directly | No write permission; only checked database functions |
| SQL injection | All values are sent as parameters |
| Requests from other websites | Origin check and `SameSite` cookies |
| Harmful uploads | Images are decoded and written again, which also removes the GPS position |
| Finding someone's home | Public positions are rounded; the address appears after confirmation |

### Screens

![Search and map](screenshots/explore.png)

![Recommendations with reasons](screenshots/recommendations.png)

![Owner dashboard](screenshots/owner-dashboard.png)

![Administrator dashboard](screenshots/admin-dashboard.png)

## 8. Results

### Tests

| Suite | Passed |
|---|---|
| Unit and database tests on the embedded database | 73, with 1 skipped |
| Database tests on PostgreSQL 16 | 40 of 40, including the skipped test |
| Python service tests | 27 of 27 |
| Browser tests of complete journeys | 19 of 19 |

[TESTING.md](TESTING.md) lists the test cases and what was not tested.

### Double bookings

400 requests were sent at once, 10 rivals for each of 40 slots. Exactly 40 were accepted and 360 were refused as conflicts. No overlap was stored. The result was the same when the row lock was skipped and only the constraint was left. The median time was 208 ms with the lock, including waiting in the queue.

### Recommendation compared with the nearest space

The simulation used the 40 demo listings, 1,000 random trips and random existing bookings. 892 trips had at least one usable space.

| Method | Usable | Distance | Price an hour | Security points |
|---|---|---|---|---|
| Nearest, ignoring time | 56.6% | 1.08 km | ₹36.4 | 45.6 |
| Nearest that is free | 100% | 1.70 km | ₹32.7 | 36.2 |
| ParkShare, best overall | 100% | 1.72 km | ₹31.7 | 35.3 |
| ParkShare, nearest | 100% | 1.70 km | ₹32.6 | 36.3 |
| ParkShare, lowest price | 100% | 2.19 km | ₹24.7 | 23.4 |
| ParkShare, better security | 100% | 2.14 km | ₹38.7 | 48.6 |

What this shows:

- **Checking the time matters most.** The closest space was closed or booked in 43.4% of the trips.
- **"Best overall" is only slightly different from the nearest free space.** Both chose the same space in 91.7% of the trips. ParkShare's choice was ₹1.03 an hour cheaper (95% interval ₹0.63 to ₹1.45), 0.02 km farther and 0.9 security points lower on average. With 40 listings spread over a city, there is often one obvious choice.
- **The preferences do what they say.** "Lowest price" saved ₹8.0 an hour for 0.49 km more. "Better security" gained 12.4 points for 0.44 km and ₹6.0 more.

These numbers describe a simulation with invented listings. They do not show that real drivers prefer the suggestions.

### Speed

The Python engine ranked 40 spaces in 0.39 ms on average, 1,000 in 10.5 ms and 5,000 in 59.1 ms, without network or database time.

## 9. Assumptions and limits

- An account has one role. A booking stays within one day, uses half-hour steps and starts at most 90 days ahead. A space has one opening window for each weekday.
- Payment is simulated, there is no platform fee, and refunds are only recorded.
- The app was tested with its local sign-in and with PostgreSQL 16, but not with a live Supabase project.
- Demo mode has no password reset. Rate limits are kept in memory, which suits one server.
- Verification is a decision by the administrator from a written note. No documents are collected.

## 10. Future work

Next steps are a pilot with real owners in one locality, real payments through a licensed provider, overnight bookings, and walking distances. Machine learning, such as demand forecasts or learned ranking, should wait for real usage data. [FUTURE_ML.md](FUTURE_ML.md) describes what each idea needs. None of it is built.

## 11. Conclusion

ParkShare AI covers the whole path from listing a space to reviewing a stay. The database prevents double bookings, which was confirmed under simultaneous load. The recommendations are easy to explain and follow the driver's preference. Their main measured benefit is that they respect time. The gain of the default weights over the nearest free space is small with the demo data, and a pilot is needed to learn whether it grows with more listings.

## References

1. D. C. Shoup, "Cruising for parking", *Transport Policy*, vol. 13, no. 6, pp. 479–486, 2006.
2. C.-L. Hwang and K. Yoon, *Multiple Attribute Decision Making: Methods and Applications*, Springer, 1981.
3. PostgreSQL documentation, "Constraints: Exclusion Constraints" and "Explicit Locking", <https://www.postgresql.org/docs/16/>.
4. Supabase documentation, "Row Level Security", <https://supabase.com/docs/guides/database/postgres/row-level-security>.
5. FastAPI documentation, <https://fastapi.tiangolo.com>.
6. MapLibre GL JS documentation, <https://maplibre.org/maplibre-gl-js/docs/>.
7. OpenStreetMap, copyright and licence, <https://www.openstreetmap.org/copyright>.
