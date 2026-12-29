import "server-only";
import type { z } from "zod";
import { getProfile } from "@/lib/auth";
import { AppError, toAppError } from "@/lib/errors";
import type { Profile, Role } from "@/lib/types";

/*
 * Every API route is built with route(), so the same checks always run first:
 *   1. the request comes from our own site (stops cross-site request forgery)
 *   2. rate limit
 *   3. signed in, with the right role
 *   4. the body matches its schema
 */
interface Options<S extends z.ZodType | undefined, A extends Role[] | "member" | "public"> {
  access: A;
  body?: S;
  /** At most `max` requests per `seconds` for each visitor and route. */
  limit?: { key: string; max: number; seconds: number };
}
type User<A> = A extends "public" ? Profile | null : Profile;
type Body<S> = S extends z.ZodType ? z.output<S> : undefined;

export function route<const A extends Role[] | "member" | "public", S extends z.ZodType | undefined = undefined>(
  options: Options<S, A>,
  handler: (ctx: { user: User<A>; body: Body<S>; params: Record<string, string>; request: Request }) => Promise<unknown>,
) {
  return async (request: Request, context: { params: Promise<Record<string, string | string[] | undefined>> }) => {
    try {
      if (request.method !== "GET") assertSameOrigin(request);
      const user = await getProfile();
      if (options.limit) rateLimit(`${options.limit.key}:${user?.id ?? clientIp(request)}`, options.limit.max, options.limit.seconds);
      if (options.access !== "public") {
        if (!user) throw new AppError(401, "SIGN_IN", "Please log in first.");
        if (Array.isArray(options.access) && !options.access.includes(user.role)) {
          throw new AppError(403, "FORBIDDEN", `This action needs ${options.access.join(" or ")} access.`);
        }
      }
      let body: unknown;
      if (options.body) {
        const json = await request.json().catch(() => { throw new AppError(400, "INVALID", "The request is not valid JSON."); });
        const parsed = options.body.safeParse(json);
        if (!parsed.success) {
          const fields = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]).reverse());
          throw new AppError(400, "INVALID", parsed.error.issues[0]?.message ?? "Please check the form.", fields);
        }
        body = parsed.data;
      }
      const params = ((await context.params) ?? {}) as Record<string, string>; // empty for routes without [id]
      if (params.id && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(params.id)) throw new AppError(404, "NOT_FOUND", "Not found.");
      const result = await handler({ user: user as User<A>, body: body as Body<S>, params, request });
      return result instanceof Response ? result : Response.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      const e = toAppError(error);
      return Response.json({ error: { code: e.code, message: e.message, fields: e.fields } }, { status: e.status, headers: { "Cache-Control": "no-store" } });
    }
  };
}

function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let ok = request.headers.get("sec-fetch-site") !== "cross-site";
  if (origin) { try { ok = ok && new URL(origin).host === host; } catch { ok = false; } }
  if (!ok) throw new AppError(403, "CROSS_SITE", "This request did not come from ParkShare.");
}

const clientIp = (r: Request) => r.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

// In-memory counters suit one server. Several servers would need a shared store.
const hits = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(key: string, max: number, seconds: number) {
  const now = Date.now();
  if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) { hits.set(key, { count: 1, resetAt: now + seconds * 1000 }); return; }
  if (++entry.count > max) throw new AppError(429, "RATE_LIMITED", "Too many attempts. Please wait a little and try again.");
}
