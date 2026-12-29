import { z } from "zod";
import { route } from "@/lib/api";
import { updateReport } from "@/lib/services/admin";

const body = z.object({ status: z.enum(["open", "in_review", "resolved", "dismissed"]), note: z.string().trim().max(1000).nullish() });
export const PATCH = route({ access: ["admin"], body }, async ({ user, params, body }) => { await updateReport(user.id, params.id, body.status, body.note ?? null); });
