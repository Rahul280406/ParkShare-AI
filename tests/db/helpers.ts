import { openDatabase, type Database, type Queryable } from "@/db/client";
import { migrate } from "@/db/migrate";

/** Tests use an in-memory database, or a throwaway one on a real server when TEST_DATABASE_URL is set. */
export async function freshDatabase() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    const db = await openDatabase({ memory: true });
    await migrate(db, { shim: true });
    return { db, drop: () => db.close() };
  }
  const admin = await openDatabase({ url });
  const name = `parkshare_test_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  await admin.query(`create database ${name}`);
  const target = new URL(url); target.pathname = `/${name}`;
  const db = await openDatabase({ url: target.toString() });
  await migrate(db, { shim: true });
  if (process.env.TEST_POSTGIS === "1") {
    const fs = await import("node:fs");
    await db.exec(fs.readFileSync("supabase/optional/postgis.sql", "utf8"));
  }
  return { db, drop: async () => { await db.close(); await admin.query(`drop database ${name} with (force)`); await admin.close(); } };
}

/** The same role switch that lib/db.ts does for every request. */
export const as = (db: Database, userId: string | null) => <T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> =>
  db.transaction(async (q: Queryable) => {
    await q.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(userId ? { sub: userId } : {})]);
    await q.query(`set local role ${userId ? "authenticated" : "anon"}`);
    return q.query<T>(sql, params);
  });

export async function addUser(db: Database, name: string, role: string) {
  const [{ id }] = await db.query<{ id: string }>("insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, 'x', $2) returning id",
    [`${name.toLowerCase()}@test.example`, JSON.stringify({ full_name: `${name} Tester`, role })]);
  return id;
}

export async function addSpace(db: Database, owner: string, change: { manual?: boolean; lat?: number; lng?: number; title?: string } = {}) {
  const [{ id }] = await db.query<{ id: string }>(
    `insert into parking_spaces (owner_id, title, description, area, parking_type, vehicle_types, price_hourly, price_daily, manual_approval)
     values ($1, $2, 'A test space with a long enough description.', 'Domlur', 'apartment', '{car}', 40, 200, $3) returning id`, [owner, change.title ?? "Test space", change.manual ?? false]);
  await db.query("insert into parking_space_private (space_id, address, lat, lng) values ($1, '42 Secret Lane, Domlur', $2, $3)", [id, change.lat ?? 12.960412, change.lng ?? 77.639281]);
  await db.query("insert into parking_availability (space_id, weekday, start_time, end_time) select $1, d, '09:00', '18:00' from generate_series(0, 6) d", [id]);
  return id;
}

/** ISO time at an IST hour, some days from today. */
export function at(hour: number, days = 3) {
  const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400e3 + hour * 3600e3 - 5.5 * 3600e3).toISOString();
}
export const BOOK = "select create_booking($1, $2, $3, 'car', 'KA01AB1234', $4) as id";
