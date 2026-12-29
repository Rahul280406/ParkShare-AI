import "server-only";
import { env, isLocalMode } from "@/lib/env";
import { openDatabase, type Database, type Queryable } from "@/db/client";

export type { Queryable };

// Next.js reloads modules during development. Keeping the connection on
// globalThis avoids opening the database again on every change.
const store = globalThis as unknown as { parkshareDb?: Promise<Database> };

export function getDb(): Promise<Database> {
  if (!store.parkshareDb) {
    store.parkshareDb = (async () => {
      const db = await openDatabase({ url: env.databaseUrl, dataDir: env.dataDir });
      if (!env.databaseUrl && isLocalMode) {
        // Embedded demo database: create the tables and sample data on first use.
        const { migrate } = await import("@/db/migrate");
        const { seed } = await import("@/db/seed/seed");
        await migrate(db, { shim: true });
        await seed(db);
      }
      return db;
    })();
    store.parkshareDb.catch(() => { store.parkshareDb = undefined; });
  }
  return store.parkshareDb;
}

/**
 * Run queries AS a signed-in user (or as an anonymous visitor with null).
 *
 * This does what Supabase does for its own API: inside one transaction it
 * switches to the `authenticated` or `anon` role and sets the user id. From then
 * on every query is filtered by Row Level Security, so a mistake in our code
 * cannot return somebody else's rows.
 */
export async function asUser<T>(userId: string | null, work: (q: Queryable) => Promise<T>): Promise<T> {
  const db = await getDb();
  return db.transaction(async (q) => {
    await q.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(userId ? { sub: userId, role: "authenticated" } : { role: "anon" }),
    ]);
    await q.query(`set local role ${userId ? "authenticated" : "anon"}`);
    return work(q);
  });
}

/** Bypasses Row Level Security. Used only for local sign-in and health checks. */
export async function asSystem<T>(work: (q: Queryable) => Promise<T>): Promise<T> {
  return (await getDb()).transaction(work);
}
