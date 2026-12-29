/*
 * Database commands:
 *   npm run db:setup     apply migrations to DATABASE_URL
 *   npm run db:seed      add the demo data to DATABASE_URL
 *   npm run db:reset     delete the embedded demo database (it is rebuilt on next start)
 *   npm run make-admin -- person@example.com
 */
import fs from "node:fs";
import path from "node:path";
import { openDatabase } from "../db/client";
import { migrate } from "../db/migrate";
import { seed } from "../db/seed/seed";

for (const file of [".env.local", ".env"]) if (fs.existsSync(file)) process.loadEnvFile(file);
const [command, argument] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

async function main() {
  if (command === "reset") {
    if (url) throw new Error("db:reset only deletes the embedded demo database. Unset DATABASE_URL to use it.");
    fs.rmSync(path.resolve(process.env.PARKSHARE_DATA_DIR || ".data"), { recursive: true, force: true });
    console.log("Demo database deleted. It is created again the next time you start the app.");
    return;
  }
  if (!url && command !== "admin") {
    console.log("DATABASE_URL is not set, so there is nothing to do: the embedded demo database sets itself up when the app starts.");
    return;
  }
  const db = await openDatabase({ url, dataDir: process.env.PARKSHARE_DATA_DIR || ".data" });
  try {
    if (command === "setup") {
      const applied = await migrate(db, { shim: !supabaseUrl });
      console.log(applied.length ? `Applied: ${applied.join(", ")}` : "The database is already up to date.");
    } else if (command === "seed") {
      let createUser;
      if (supabaseUrl) {
        const key = process.env.SUPABASE_SERVICE_ROLE_KEY, password = process.env.DEMO_USER_PASSWORD;
        if (!key || !password) throw new Error("Seeding Supabase needs SUPABASE_SERVICE_ROLE_KEY and DEMO_USER_PASSWORD (choose a strong one: it also opens the demo admin account).");
        const { createClient } = await import("@supabase/supabase-js");
        const admin = createClient(supabaseUrl, key, { auth: { persistSession: false } }).auth.admin;
        createUser = async (u: { email: string; fullName: string; role: string }) => {
          const { data, error } = await admin.createUser({ email: u.email, password, email_confirm: true, user_metadata: { full_name: u.fullName, role: u.role } });
          if (error) throw error;
          return data.user.id;
        };
      }
      console.log((await seed(db, createUser)) ? "Demo data added." : "Demo data is already there.");
    } else if (command === "admin") {
      const rows = await db.query("update profiles set role = 'admin' where email = $1 returning id", [(argument ?? "").toLowerCase()]);
      console.log(rows.length ? `${argument} is now an administrator.` : `No account uses ${argument}. Register it first.`);
    } else throw new Error("Use one of: setup, seed, reset, admin <email>");
  } finally { await db.close(); }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
