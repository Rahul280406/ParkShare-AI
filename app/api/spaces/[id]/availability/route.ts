import { z } from "zod";
import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { busySlots, setAvailability } from "@/lib/services/spaces";
import { availabilitySchema, date } from "@/lib/validation";

/** Busy times on one day, without any detail about who booked. */
export const GET = route({ access: "public" }, async ({ user, params, request }) => {
  const day = date.safeParse(new URL(request.url).searchParams.get("date"));
  if (!day.success) throw new AppError(400, "INVALID", "Add ?date=YYYY-MM-DD.");
  return { busy: await busySlots(user?.id ?? null, params.id, day.data) };
});
export const PUT = route({ access: ["owner"], body: z.object({ availability: availabilitySchema }) },
  ({ user, params, body }) => setAvailability(user.id, params.id, body.availability));
