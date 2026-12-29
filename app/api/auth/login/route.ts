import { rateLimit, route } from "@/lib/api";
import { signIn } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";

export const POST = route({ access: "public", body: loginSchema, limit: { key: "login", max: 30, seconds: 900 } },
  async ({ body }) => {
    rateLimit(`login-email:${body.email}`, 10, 900); // slows password guessing on one account
    const profile = await signIn(body.email, body.password);
    return { role: profile.role };
  });
