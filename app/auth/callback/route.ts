import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/auth/supabase";
import { isLocalMode } from "@/lib/env";

/** Supabase sends people here from the confirmation email. */
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  if (!isLocalMode && code) await (await supabaseServer()).auth.exchangeCodeForSession(code);
  redirect("/login");
}
