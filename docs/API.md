# API reference

There are two APIs. The web app's REST API lives under `/api`. The Python recommendation service is called only by the server.

## Rules for every request to `/api`

- Send and receive JSON, except photo uploads.
- Sign-in uses an HTTP-only cookie set by `POST /api/auth/login`.
- Requests that change data must come from the same website. Others get `403 CROSS_SITE`. Command-line tools that send no `Origin` header are accepted.
- Dates are `YYYY-MM-DD` and times are `HH:MM` on the hour or half hour, in Indian Standard Time. `24:00` is midnight at the end of the day. Responses use UTC timestamps.
- Amounts are in rupees.

Errors always look like this. `fields` appears when form fields are wrong.

```json
{ "error": { "code": "SLOT_TAKEN", "message": "Someone has already booked this space for part of that time." } }
```

| Status | Codes |
|---|---|
| 400 | `INVALID`, `TOO_MANY` |
| 401 | `SIGN_IN`, or a wrong email or password |
| 403 | `FORBIDDEN`, `CROSS_SITE` |
| 404 | `NOT_FOUND` |
| 409 | `SLOT_TAKEN`, `UNAVAILABLE`, `PRICE_CHANGED`, `DUPLICATE`, `HAS_BOOKINGS`, `IN_USE` |
| 413 | `TOO_LARGE` |
| 429 | `RATE_LIMITED` |
| 500 | `SERVER_ERROR` |

## Accounts

| Method and path | Access | Body | Result |
|---|---|---|---|
| `POST /api/auth/register` | Everyone | `fullName`, `email`, `password`, `role` (`driver` or `owner`) | `signedIn`, `role` |
| `POST /api/auth/login` | Everyone | `email`, `password` | `role` |
| `POST /api/auth/logout` | Everyone | None | `ok` |
| `GET /api/profile` | Member | None | Own profile |
| `PATCH /api/profile` | Member | `full_name`, and optionally `phone`, `owner_type`, `pref_profile`, `pref_vehicle`, `pref_max_price` | Updated profile |
| `POST /api/profile/verification` | Owner | `note` | `ok` |
| `GET /api/notifications` | Member | None | `notifications` |
| `PATCH /api/notifications` | Member | None | Marks all as read |

## Search

`POST /api/search`, for everyone. Only the first five fields are required.

```json
{
  "lat": 12.9345, "lng": 77.6197,
  "date": "2027-01-15", "start": "10:00", "end": "13:00",
  "vehicle": "car", "maxDistance": 5, "maxPrice": 80,
  "covered": false, "security": ["cctv"], "amenities": [],
  "preference": "best"
}
```

`preference` is `best`, `nearest`, `price` or `security`. Send `weights` with `distance`, `price`, `availability` and `quality` to set your own; they are scaled to add up to 1.

The answer has `spaces`, with the free time around the request, and `recommendation`, described [below](#recommendation-service).

`GET /api/geocode?q=koramangala`, for everyone, returns `places` in the Bengaluru region.

## Parking spaces

| Method and path | Access | Body or query | Result |
|---|---|---|---|
| `GET /api/spaces` | Owner | None | Own listings |
| `POST /api/spaces` | Owner | Listing (below) | `201`, `id` |
| `GET /api/spaces/{id}` | Everyone | None | Details, hours, photos and reviews |
| `PUT /api/spaces/{id}` | Listing's owner | Listing | Updated listing |
| `DELETE /api/spaces/{id}` | Listing's owner | None | `deleted`, or `archived` when past bookings exist |
| `PATCH /api/spaces/{id}/status` | Listing's owner | `status`: `active` or `inactive` | New status |
| `GET /api/spaces/{id}/availability?date=` | Everyone | Date | Busy times, without names |
| `PUT /api/spaces/{id}/availability` | Listing's owner | `availability` | Saved hours |
| `POST /api/spaces/{id}/photos` | Listing's owner | Form data with `photo`: JPEG, PNG or WebP, up to 5 MB | `201`, `photo` |
| `DELETE /api/spaces/{id}/photos` | Listing's owner | `photo_id` | `ok` |
| `PUT` or `DELETE /api/saved/{id}` | Driver | None | Saves or removes a favourite |

A listing:

```json
{
  "title": "Quiet garage on 12th Main",
  "description": "Private garage with a wide entrance and a light inside.",
  "address": "123, 12th Main Road, Indiranagar", "area": "Indiranagar", "city": "Bengaluru",
  "lat": 12.9719, "lng": 77.6412, "access_instructions": "Ring the bell at the gate.",
  "parking_type": "garage", "vehicle_types": ["car", "two_wheeler"], "is_covered": true,
  "security_features": ["cctv", "gated"], "amenities": [],
  "price_hourly": 40, "price_daily": 250, "manual_approval": false, "restrictions": null,
  "availability": [{ "weekday": 1, "start_time": "09:00", "end_time": "18:00" }]
}
```

`address`, `lat`, `lng` and `access_instructions` are private. Only the owner, administrators and drivers with a confirmed booking can read them. Everyone else gets coordinates rounded to about 100 m.

## Bookings

| Method and path | Access | Body | Result |
|---|---|---|---|
| `GET /api/bookings` | Member | None | Bookings the member may see |
| `POST /api/bookings` | Driver | Below | `201`, `id` |
| `GET /api/bookings/{id}` | Its driver, its owner, administrator | None | Booking |
| `POST /api/bookings/{id}/decision` | Its owner | `approve`, optional `reason` | `ok` |
| `POST /api/bookings/{id}/cancel` | Its driver, its owner, administrator | Optional `reason` | `ok` |
| `POST /api/reviews` | Its driver | `booking_id`, `rating` 1 to 5, optional `comment` | `201` |

```json
{
  "space_id": "632eb5cb-5b86-4989-95cd-1d615d139869",
  "date": "2027-01-15", "start": "10:00", "end": "13:00",
  "vehicle": "car", "vehicle_number": "KA 01 AB 1234", "expected_total": 120
}
```

The database calculates the price. If it differs from `expected_total`, the answer is `409 PRICE_CHANGED`, so nobody pays a price they did not see.

## Reports and administration

| Method and path | Access | Body |
|---|---|---|
| `POST /api/reports` | Everyone. Visitors must add `contact_email` | `category` (`listing`, `booking`, `user`, `support`), `subject`, `details`, optional `space_id`, `booking_id` |
| `PATCH /api/admin/users/{id}` | Administrator | `status` (`active`, `suspended`) or `verified` (true, false), optional `reason` |
| `PATCH /api/admin/spaces/{id}` | Administrator | `status` (`active`, `inactive`, `suspended`), optional `reason` |
| `PATCH /api/admin/reports/{id}` | Administrator | `status` (`open`, `in_review`, `resolved`, `dismissed`), optional `note` |

`GET /api/health` shows which database, sign-in and recommendation engine are in use.

## Rate limits

| Action | Limit for each visitor |
|---|---|
| Log in | 30 in 15 minutes, and 10 for each email address |
| Register | 10 an hour |
| Search | 120 a minute |
| Address search | 20 a minute |
| Book | 30 an hour |
| Create a listing | 20 an hour |
| Upload a photo | 60 an hour |
| Send a report | 10 an hour |

## Recommendation service

Interactive documentation: <http://localhost:8000/docs> while the service runs.

| Method and path | Purpose |
|---|---|
| `GET /health` | Status and version |
| `GET /v1/profiles` | Weights of each preference |
| `POST /v1/recommendations` | Ranks up to 2,000 spaces. Needs `Authorization: Bearer <token>` when `RECOMMENDER_TOKEN` is set |

One ranked space from a real answer:

```json
{
  "id": "632eb5cb-5b86-4989-95cd-1d615d139869",
  "score": 82.9,
  "components":    { "distance": 97, "price": 66.7, "availability": 80, "quality": 86.7 },
  "contributions": { "distance": 33.9, "price": 20, "availability": 16, "quality": 13 },
  "distance_km": 0.151, "total_price": 120, "effective_hourly": 40,
  "reasons": ["150 m from your destination in a straight line", "₹40 an hour for this booking"],
  "cautions": []
}
```

Spaces that cannot be used are listed in `excluded` with a reason, for example "Not open for the complete time".
