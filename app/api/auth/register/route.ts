import { route } from "@/lib/api";
import { signUp } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";

export const POST = route({ access: "public", body: registerSchema, limit: { key: "register", max: 10, seconds: 3600 } },
  async ({ body }) => ({ signedIn: await signUp(body), role: body.role }));
