# Setup

The app has two modes that share the same pages, API and SQL.

| | Local demo mode | Supabase mode |
|---|---|---|
| Use it for | Trying, developing, presenting | A real deployment |
| Setup | None | A free Supabase project |
| Database | PostgreSQL embedded in the app (PGlite), stored in `.data` | Supabase PostgreSQL |
| Sign-in | Built in, with hashed passwords | Supabase Auth |
| Photos | `.data/uploads` | Supabase Storage |

## 1. Local demo mode

1. Install [Node.js 22 or newer](https://nodejs.org).
2. Open a terminal in this folder and run:

   ```bash
   npm install
   npm run dev
   ```

3. Open <http://localhost:3000> and log in with a demo account from the [README](../README.md).

The demo database is created on the first visit. To start again with fresh demo data, stop the app and run `npm run db:reset`. Only one running app can use the embedded database at a time.

## 2. Python recommendation service

The app works without this service because it has a built-in copy of the formula. With the service running, the recommendation page says "with the Python service".

You need Python 3.11 or newer. In a second terminal:

```bash
cd recommender
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

Create `.env.local` in the main folder with this line, then restart the app:

```text
RECOMMENDER_URL=http://localhost:8000
```

The service documents itself at <http://localhost:8000/docs>. Both engines read their weights from `recommender/config.json`. Restart both after changing it. The tests in `tests/unit/parity.test.ts` check that they give the same answers; `python -m tests.make_fixtures` (run in `recommender/`) refreshes the expected answers.

## 3. Connect Supabase

> These steps follow the Supabase documentation and the migrations were tested on PostgreSQL 16 with a role that has similar limits. They have not been run against a live Supabase project yet, so allow time for a first check.

1. Create a project at <https://supabase.com>.
2. Copy `.env.example` to `.env.local` and fill in three values:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from the project's API settings
   - `DATABASE_URL` from **Connect**, using the **Session pooler** string and your database password
3. Create the tables, functions and security rules:

   ```bash
   npm run db:setup
   ```

4. In **Authentication > URL Configuration**, set the site URL and add `http://localhost:3000/auth/callback` as a redirect URL. Add your real address when you deploy.
5. Start the app and register an account. If email confirmation is on, open the link in the email first.
6. Make yourself administrator. Nobody can register as one.

   ```bash
   npm run make-admin -- you@example.com
   ```

**Optional demo data.** Set `SUPABASE_SERVICE_ROLE_KEY` and a strong `DEMO_USER_PASSWORD` in `.env.local`, run `npm run db:seed`, then remove both values. That password also opens the demo administrator account, so never seed a public site with the password printed in the README.

**Optional PostGIS.** Run `supabase/optional/postgis.sql` in the SQL editor. Radius search then uses a spatial index. Results stay the same, and it only matters with many thousands of listings.

**Your own PostgreSQL.** Set only `DATABASE_URL`, then run `npm run db:setup` and `npm run db:seed`. Sign-in and photos stay in local mode. The database user must be allowed to create roles and extensions. `db:seed` uses the public demo password, so do this only for private use.

## 4. Run the production build

```bash
npm run build
npm start
```

In production the login cookie is sent only over HTTPS or to `localhost`. To show the app to another device on a trusted Wi-Fi network without HTTPS, start it with `LOCAL_HTTP=1`.

## 5. Deployment checklist

- Host the Next.js app on a service that runs Node.js. Use Supabase mode: hosts with temporary disks would lose the `.data` folder.
- Put the secrets (`DATABASE_URL`, `RECOMMENDER_TOKEN`) in the host's secret settings. Only names that start with `NEXT_PUBLIC_` reach the browser.
- Set `DATABASE_CA_CERT` to the certificate file you download from Supabase. Without it the connection is encrypted, but the server's identity is not checked.
- Host `recommender/` separately, set the same `RECOMMENDER_TOKEN` in both places, and set `RECOMMENDER_URL`.
- Rate limits are counted in memory, per server, by the first address in `X-Forwarded-For`. Use a proxy that overwrites that header, and move the counters to a shared store before running several servers.
- The public Nominatim server allows light use only (one request a second). Set `GEOCODER_USER_AGENT` to identify your site, or use your own server.

## Problems

| What you see | What to do |
|---|---|
| "Supabase mode also needs DATABASE_URL" | Add `DATABASE_URL`, or remove both Supabase values to return to demo mode |
| The map is simple and shows fewer streets | OpenFreeMap could not be reached, so the bundled Bengaluru map is used. Everything still works |
| Address search finds only well-known places | The geocoder could not be reached. Pick a listed landmark or click the map |
| "Use my location" does nothing useful | Browsers allow location only on `localhost` or HTTPS |
| The demo database does not open | Stop other copies of the app, then run `npm run db:reset` |
