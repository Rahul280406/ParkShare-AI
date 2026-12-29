import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/** Supabase client for this request. It keeps its session in HTTP cookies. */
export async function supabaseServer() {
  if (!env.supabase) throw new Error("Supabase is not configured");
  const jar = await cookies();
  return createServerClient(env.supabase.url, env.supabase.anonKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        // Pages cannot set cookies; proxy.ts refreshes the session for them.
        try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {}
      },
    },
  });
}
