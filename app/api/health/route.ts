import { asSystem } from "@/lib/db";
import { env, isLocalMode } from "@/lib/env";

export async function GET() {
  try {
    await asSystem((q) => q.query("select 1"));
    return Response.json({ status: "ok", auth: isLocalMode ? "local" : "supabase", database: env.databaseUrl ? "postgres" : "embedded", recommender: env.recommenderUrl ? "fastapi" : "built-in" });
  } catch {
    return Response.json({ status: "error" }, { status: 503 });
  }
}
