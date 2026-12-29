import { z } from "zod";
import { route } from "@/lib/api";
import { setSpaceStatusAsAdmin } from "@/lib/services/admin";

const body = z.object({ status: z.enum(["active", "inactive", "suspended"]), reason: z.string().trim().max(300).nullish() });
export const PATCH = route({ access: ["admin"], body }, async ({ user, params, body }) => { await setSpaceStatusAsAdmin(user.id, params.id, body.status, body.reason ?? null); });
