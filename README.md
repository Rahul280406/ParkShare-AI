# ParkShare AI

A peer-to-peer parking web app for Bengaluru. People who own unused parking space list it by the hour or day. Drivers find a space near their destination, see why it is recommended, and book it without double bookings.

Built as a 5th-semester Computer Science mini-project, with a structure that can grow into a final-year project.

![Search results with a map](docs/screenshots/explore.png)

## Run it in two commands

You need [Node.js 22 or newer](https://nodejs.org). You do not need an account, a database or an API key.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The first page takes a few seconds, because the app creates its own demo database in `.data`.

| Demo account | Email | Password |
|---|---|---|
| Driver | `driver@parkshare.test` | `ParkShare123` |
| Space owner | `owner@parkshare.test` | `ParkShare123` |
| Administrator | `admin@parkshare.test` | `ParkShare123` |

To also run the Python recommendation service, or to connect Supabase, follow [docs/SETUP.md](docs/SETUP.md).

## What it does

- **Drivers** search by destination, time, vehicle, price and features, on a list or a map. They get ranked recommendations with reasons, book, cancel, save, review and report.
- **Owners** create listings with photos, opening hours and prices, approve or decline requests, and follow their earnings and reviews.
- **Administrators** verify owners, suspend members or listings, monitor bookings and resolve reports.

## What is simulated

- **Payment.** No card details are asked for and no money moves.
- **Demo data.** The 40 listings, the members, bookings and reviews are invented and carry a "Demo" label.
- **"AI" in the name.** Recommendations use an explainable weighted formula. Nothing is trained. [docs/FUTURE_ML.md](docs/FUTURE_ML.md) lists machine learning ideas that are planned and not built.

## How it is built

| Part | Technology |
|---|---|
| Web app and REST API | Next.js, React, TypeScript, Tailwind CSS, shadcn/ui-style components, Framer Motion |
| Forms and validation | React Hook Form, Zod |
| Recommendation service | Python, FastAPI |
| Database | PostgreSQL through Supabase, or embedded in the app for the demo (PGlite) |
| Sign-in and photos | Supabase Auth and Storage, or local versions for the demo |
| Maps | MapLibre GL JS, OpenStreetMap data |

![Architecture](docs/diagrams/architecture.png)

## Folders

```text
app/                 pages and the REST API (app/api)
  (public)/          landing, explore, space details, booking, login
  driver/ owner/ admin/   one area for each role
components/          interface parts: map, search, owner forms, dialogs
lib/                 server logic
  services/          listings, bookings, members, administration
  recommend/         calls the Python service; holds the built-in copy
  auth/              Supabase or local sign-in
  validation.ts      the rules shared by forms and API
db/                  database connection, migrations runner, demo data
supabase/
  migrations/        tables, functions and security rules (SQL)
  optional/          PostGIS version of the radius search
recommender/         FastAPI service, its tests and the evaluation
tests/               unit, database and browser tests
scripts/             database commands, booking benchmark
docs/                guides, diagrams, evaluation results, report
```

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start for development |
| `npm run build` then `npm start` | Start the production build |
| `npm test` | Unit and database tests |
| `npm run test:e2e` | Browser tests (build first) |
| `npm run lint`, `npm run typecheck` | Code checks |
| `npm run db:reset` | Delete the local demo database; it is rebuilt on the next start |
| `npm run db:setup`, `npm run db:seed` | Prepare a real database |

## Documentation

- [Setup and deployment](docs/SETUP.md)
- [API reference](docs/API.md)
- [Diagrams: architecture, ER, use case, data flow](docs/DIAGRAMS.md)
- [Test cases and results](docs/TESTING.md)
- [Project report](docs/PROJECT_REPORT.md)
- [Planned machine learning](docs/FUTURE_ML.md)

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the Open Database License (ODbL). Street tiles come from [OpenFreeMap](https://openfreemap.org). The offline map in `public/map/bengaluru.geojson` was simplified from [Overture Maps](https://overturemaps.org) release 2026-12-16.0, and is available under the ODbL too.
