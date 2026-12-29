/*
 * Measures double-booking protection with truly simultaneous requests.
 *   TEST_DATABASE_URL=postgres://... npx tsx scripts/benchmark-booking.ts
 * It creates and removes its own temporary database on that server.
 */
import fs from "node:fs";
import type { Database } from "../db/client";
import { BOOK, addSpace, addUser, as, at, freshDatabase } from "../tests/db/helpers";

const SLOTS = 40, RIVALS = 10;

async function round(db: Database, withLock: boolean) {
  const owner = await addUser(db, `Owner${withLock}`, "owner");
  const spaces: string[] = [], drivers: string[] = [];
  for (let i = 0; i < SLOTS; i++) spaces.push(await addSpace(db, owner));
  for (let i = 0; i < RIVALS; i++) drivers.push(await addUser(db, `R${withLock}${i}`, "driver"));
  const attempts = spaces.flatMap((s) => drivers.map((d, i) => ({ s, d, from: 10 + (i % 4) * 0.5 }))).sort(() => Math.random() - 0.5);
  const times: number[] = [];
  const started = performance.now();
  const results = await Promise.allSettled(attempts.map(async ({ s, d, from }) => {
    const t = performance.now();
    try {
      if (withLock) return await as(db, d)(BOOK, [s, at(from), at(from + 3), null]);
      // Straight to the table: only the exclusion constraint protects the slot.
      return await db.query(`insert into bookings (space_id, driver_id, start_at, end_at, vehicle_type, status, price_hourly, price_daily, total_amount)
        values ($1, $2, $3, $4, 'car', 'confirmed', 40, 200, 120)`, [s, d, at(from), at(from + 3)]);
    } finally { times.push(performance.now() - t); }
  }));
  const [{ overlaps }] = await db.query<{ overlaps: number }>(
    `select count(*) as overlaps from bookings a join bookings b on a.space_id = b.space_id and a.id < b.id and a.start_at < b.end_at and a.end_at > b.start_at
      where a.status = 'confirmed' and b.status = 'confirmed'`);
  const refused = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
  const expected = refused.filter((r) => /SLOT_TAKEN|bookings_no_overlap/.test(String(r.reason?.message))).length;
  // A deadlock error is also safe: PostgreSQL cancels one of the two inserts.
  const deadlocks = refused.filter((r) => r.reason?.code === "40P01").length;
  times.sort((a, b) => a - b);
  return { protection: withLock ? "create_booking() with row lock" : "exclusion constraint alone", attempts: attempts.length, slots: SLOTS, accepted: attempts.length - refused.length, refused_as_conflict: expected, refused_as_deadlock: deadlocks, other_errors: refused.length - expected - deadlocks, overlapping_pairs_stored: overlaps, total_ms: Math.round(performance.now() - started), median_ms: Math.round(times[times.length >> 1]), p95_ms: Math.round(times[Math.floor(times.length * 0.95)]) };
}

async function main() {
  if (!process.env.TEST_DATABASE_URL) throw new Error("Set TEST_DATABASE_URL to a PostgreSQL server. The embedded database has one connection and cannot race.");
  process.env.DATABASE_POOL_SIZE ??= "40";
  const { db, drop } = await freshDatabase();
  try {
    const rows = [await round(db, true), await round(db, false)];
    console.table(rows);
    fs.mkdirSync("docs/evaluation", { recursive: true });
    fs.writeFileSync("docs/evaluation/booking-conflicts.json", JSON.stringify({ pool_size: Number(process.env.DATABASE_POOL_SIZE), rows }, null, 2));
  } finally { await drop(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
