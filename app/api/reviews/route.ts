import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createReview } from "@/lib/services/bookings";
import { reviewSchema } from "@/lib/validation";

export const POST = route({ access: ["driver"], body: reviewSchema }, async ({ user, body }) => {
  const rows = await createReview(user.id, body);
  if (!rows.length) throw new AppError(404, "NOT_FOUND", "Booking not found.");
  return Response.json({ ok: true }, { status: 201 });
});
