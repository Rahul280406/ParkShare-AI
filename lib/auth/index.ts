import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env, isLocalMode } from "@/lib/env";
import { asSystem, asUser } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { hashPassword, hashToken, newToken, verifyPassword } from "./password";
import { supabaseServer } from "./supabase";
import type { Profile, Role } from "@/lib/types";

const COOKIE = "parkshare_session";
const SESSION_DAYS = 7;

export interface SignUpInput { email: string; password: string; fullName: string; role: "driver" | "owner" }

// ---------------------------------------------------------------- sign up / in / out
/** Returns false when the account must first be confirmed by email (Supabase). */
export async function signUp(input: SignUpInput): Promise<boolean> {
  if (!isLocalMode) {
    const { data, error } = await (await supabaseServer()).auth.signUp({
      email: input.email, password: input.password,
      options: { data: { full_name: input.fullName, role: input.role } },
    });
    if (error) throw new AppError(error.status === 429 ? 429 : 400, "SIGN_UP_FAILED", error.message);
    return Boolean(data.session);
  }
  const passwordHash = await hashPassword(input.password);
  const [user] = await asSystem((q) => q.query<{ id: string }>(
    `insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, $2, $3)
     on conflict (email) do nothing returning id`,
    [input.email, passwordHash, JSON.stringify({ full_name: input.fullName, role: input.role })]));
  if (!user) throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists. Log in instead.");
  await startLocalSession(user.id);
  return true;
}

export async function signIn(email: string, password: string): Promise<Profile> {
  const wrong = new AppError(401, "BAD_CREDENTIALS", "The email or password is not correct.");
  let userId: string;
  if (!isLocalMode) {
    const { data, error } = await (await supabaseServer()).auth.signInWithPassword({ email, password });
    if (error?.code === "email_not_confirmed") throw new AppError(403, "UNCONFIRMED", "Confirm your email first. Check your inbox for the link.");
    if (error || !data.user) throw wrong;
    userId = data.user.id;
  } else {
    const [user] = await asSystem((q) => q.query<{ id: string; encrypted_password: string }>(
      "select id, encrypted_password from auth.users where email = $1", [email]));
    // Hash even when the account does not exist, so timing does not reveal it.
    const ok = await verifyPassword(password, user?.encrypted_password ?? "scrypt$AAAA$" + "A".repeat(86) + "==");
    if (!user || !ok) throw wrong;
    userId = user.id;
  }
  const profile = await loadProfile(userId);
  if (!profile) throw wrong;
  if (profile.status === "suspended") {
    if (!isLocalMode) await (await supabaseServer()).auth.signOut();
    throw new AppError(403, "SUSPENDED", "This account is suspended. Contact support if you think this is a mistake.");
  }
  if (isLocalMode) await startLocalSession(userId);
  return profile;
}

export async function signOut() {
  if (!isLocalMode) { await (await supabaseServer()).auth.signOut(); return; }
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await asSystem((q) => q.query("delete from auth.local_sessions where token_hash = $1", [hashToken(token)]));
  jar.delete(COOKIE);
}

async function startLocalSession(userId: string) {
  const token = newToken();
  await asSystem(async (q) => {
    await q.query("delete from auth.local_sessions where expires_at < now()");
    await q.query("insert into auth.local_sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))",
      [hashToken(token), userId, SESSION_DAYS]);
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
    // Browsers treat http://localhost as secure enough; LOCAL_HTTP=1 allows a LAN demo.
    secure: process.env.NODE_ENV === "production" && process.env.LOCAL_HTTP !== "1",
  });
}

// ---------------------------------------------------------------- who is asking?
async function currentUserId(): Promise<string | null> {
  if (env.supabase) {
    // getUser() checks the token with Supabase; getSession() would trust the cookie.
    const { data } = await (await supabaseServer()).auth.getUser();
    return data.user?.id ?? null;
  }
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [s] = await asSystem((q) => q.query<{ user_id: string }>(
    "select user_id from auth.local_sessions where token_hash = $1 and expires_at > now()", [hashToken(token)]));
  return s?.user_id ?? null;
}

async function loadProfile(userId: string): Promise<Profile | null> {
  const [p] = await asUser(userId, (q) => q.query<Profile>("select * from profiles where id = $1", [userId]));
  return p ?? null;
}

/** The signed-in, active member, or null. Read once per request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const id = await currentUserId();
  const profile = id ? await loadProfile(id) : null;
  return profile?.status === "active" ? profile : null;
});

export const HOME: Record<Role, string> = { driver: "/driver", owner: "/owner", admin: "/admin" };

/** For pages: sends visitors to login and other roles to their own dashboard. */
export async function requirePage(role: Role): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(HOME[role])}`);
  if (profile.role !== role) redirect(HOME[profile.role]);
  return profile;
}
