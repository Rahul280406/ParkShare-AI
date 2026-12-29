import { z } from "zod";
import { route } from "@/lib/api";
import { decideBooking } from "@/lib/services/bookings";

const body = z.object({ approve: z.boolean(), reason: z.string().trim().max(300).nullish() });
export const POST = route({ access: ["owner"], body }, async ({ user, params, body }) => { await decideBooking(user.id, params.id, body.approve, body.reason ?? null); });
