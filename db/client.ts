import path from "node:path";
import fs from "node:fs";

// One small interface over two PostgreSQL engines:
//   - `pg`      connects to a real server (Supabase or your own)
//   - `PGlite`  runs PostgreSQL inside Node.js, so the demo needs no setup

export type Row = Record<string, unknown>;
export interface Queryable {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface Database extends Queryable {
  exec(sql: string): Promise<void>;
  transaction<T>(work: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  kind: "pglite" | "postgres";
}

// PostgreSQL type ids: 20 = bigint, 1700 = numeric, 1184 = timestamptz.
// Amounts here are small, so ordinary numbers are safe. Times become ISO text.
const toNumber = (v: string) => Number(v);
const toIso = (v: string) => new Date(v).toISOString();

export async function openDatabase(opts: { url?: string; dataDir?: string; memory?: boolean }): Promise<Database> {
  return opts.url ? openPostgres(opts.url) : openPglite(opts.memory ? undefined : opts.dataDir ?? ".data");
}

async function openPostgres(url: string): Promise<Database> {
  const { default: pg } = await import("pg");
  pg.types.setTypeParser(20, toNumber);
  pg.types.setTypeParser(1700, toNumber);
  pg.types.setTypeParser(1184, toIso);
  const pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_SIZE || 10),
    ssl: /localhost|127\.0\.0\.1/.test(url) || process.env.DATABASE_SSL === "off"
      ? undefined
      // Set DATABASE_CA_CERT to Supabase's downloadable certificate to verify the server.
      : process.env.DATABASE_CA_CERT
        ? { ca: fs.readFileSync(process.env.DATABASE_CA_CERT, "utf8") }
        : { rejectUnauthorized: false },
  });
  pool.on("error", (e) => console.error("database connection error:", e.message));
  return {
    kind: "postgres",
    query: async <T,>(sql: string, params?: unknown[]) => (await pool.query(sql, params)).rows as T[],
    exec: async (sql) => { await pool.query(sql); },
    async transaction(work) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query("begin");
        const result = await work({
          query: async <T,>(sql: string, params?: unknown[]) => (await client.query(sql, params)).rows as T[],
        });
        await client.query("commit");
        return result;
      } catch (error) {
        // A connection that cannot roll back must not go back into the pool.
        await client.query("rollback").catch((e) => { broken = e; });
        throw error;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end(),
  };
}

async function openPglite(dataDir?: string): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { btree_gist } = await import("@electric-sql/pglite/contrib/btree_gist");
  let location: string | undefined;
  if (dataDir) {
    location = path.resolve(/* turbopackIgnore: true */ process.cwd(), dataDir, "postgres");
    fs.mkdirSync(path.dirname(location), { recursive: true });
  }
  const lite = await PGlite.create({
    dataDir: location,
    extensions: { btree_gist },
    parsers: { 20: toNumber, 1700: toNumber, 1184: toIso },
  });
  return {
    kind: "pglite",
    query: async <T,>(sql: string, params?: unknown[]) => (await lite.query<T>(sql, params as never[])).rows,
    exec: async (sql) => { await lite.exec(sql); },
    transaction: (work) =>
      lite.transaction((tx) =>
        work({ query: async <T,>(sql: string, params?: unknown[]) => (await tx.query<T>(sql, params as never[])).rows }),
      ) as Promise<never>,
    close: () => lite.close(),
  };
}
