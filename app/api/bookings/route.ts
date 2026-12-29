import { route } from "@/lib/api";
import { createBooking, listBookings } from "@/lib/services/bookings";
import { bookingSchema } from "@/lib/validation";

export const GET = route({ access: "member" }, async ({ user }) => ({ bookings: await listBookings(user) }));
export const POST = route({ access: ["driver"], body: bookingSchema, limit: { key: "book", max: 30, seconds: 3600 } },
  async ({ user, body }) => Response.json({ id: await createBooking(user.id, body) }, { status: 201 }));
