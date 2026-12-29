import { route } from "@/lib/api";
import { cancelBooking } from "@/lib/services/bookings";
import { reasonSchema } from "@/lib/validation";

export const POST = route({ access: "member", body: reasonSchema }, async ({ user, params, body }) => { await cancelBooking(user.id, params.id, body.reason); });
