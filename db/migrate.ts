import fs from "node:fs";
import path from "node:path";
import type { Database } from "./client";

/**
 * Applies the SQL files in supabase/migrations once, in order.
 * `shim` first recreates the parts of Supabase we need (local mode only).
 */
export async function migrate(db: Database, opts: { shim: boolean }): Promise<string[]> {
  const root = process.cwd();
  await db.exec(`create schema if not exists migrations;
    create table if not exists migrations.applied (name text primary key, applied_at timestamptz not null default now());`);
  const done = new Set((await db.query<{ name: string }>("select name from migrations.applied")).map((r) => r.name));

  const files: string[] = [];
  for (const dir of [...(opts.shim ? ["db/local"] : []), "supabase/migrations"]) {
    const full = path.join(/* turbopackIgnore: true */ root, dir);
    for (const f of fs.readdirSync(full).filter((f) => f.endsWith(".sql")).sort()) files.push(path.join(dir, f));
  }

  const applied: string[] = [];
  for (const file of files) {
    const name = path.basename(file);
    if (done.has(name)) continue;
    const sql = fs.readFileSync(path.join(/* turbopackIgnore: true */ root, file), "utf8");
    // One batch = one transaction: a migration is applied completely or not at all.
    await db.exec(`begin;\n${sql}\ninsert into migrations.applied (name) values ('${name}');\ncommit;`)
      .catch(async (e) => { await db.exec("rollback").catch(() => {}); throw new Error(`Migration ${name} failed: ${e.message}`); });
    applied.push(name);
  }
  return applied;
}
