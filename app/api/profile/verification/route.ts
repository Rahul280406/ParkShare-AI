import { z } from "zod";
import { route } from "@/lib/api";
import { requestVerification } from "@/lib/services/members";

const body = z.object({ note: z.string().trim().min(10, "Write at least 10 characters.").max(500) });
export const POST = route({ access: ["owner"], body }, async ({ user, body }) => { await requestVerification(user.id, body.note); });
