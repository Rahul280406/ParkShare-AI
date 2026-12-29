import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { getBooking } from "@/lib/services/bookings";

export const GET = route({ access: "member" }, async ({ user, params }) => {
  const booking = await getBooking(user, params.id);
  if (!booking) throw new AppError(404, "NOT_FOUND", "Booking not found.");
  return booking;
});
