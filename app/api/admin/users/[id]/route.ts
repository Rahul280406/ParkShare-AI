import { z } from "zod";
import { route } from "@/lib/api";
import { setUserStatus, setVerification } from "@/lib/services/admin";

const reason = z.string().trim().max(300).nullish().transform((v) => v || null);
const body = z.union([
  z.object({ status: z.enum(["active", "suspended"]), reason }),
  z.object({ verified: z.boolean(), reason }),
]);
export const PATCH = route({ access: ["admin"], body }, async ({ user, params, body }) => {
  if ("status" in body) await setUserStatus(user.id, params.id, body.status, body.reason);
  else await setVerification(user.id, params.id, body.verified, body.reason);
});
