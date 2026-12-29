/** An error whose message is safe to show to the person using the app. */
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

const STATUS: Record<string, number> = {
  FORBIDDEN: 403, NOT_FOUND: 404, INVALID: 400, UNAVAILABLE: 409, SLOT_TAKEN: 409,
  DUPLICATE: 409, PRICE_CHANGED: 409, HAS_BOOKINGS: 409,
};

/** Turns database errors into AppErrors. Unknown ones stay hidden from users. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const e = error as { code?: string; message?: string; constraint?: string };
  const match = /^([A-Z_]+): ([\s\S]+)$/.exec(e?.message ?? "");
  if (e?.code === "P0001" && match) return new AppError(STATUS[match[1]] ?? 400, match[1], match[2]);
  switch (e?.code) {
    case "42501": return new AppError(403, "FORBIDDEN", "You do not have permission to do that.");
    case "23P01": return new AppError(409, "SLOT_TAKEN", "Someone has already booked this space for part of that time.");
    case "23505": return new AppError(409, "DUPLICATE", "That already exists.");
    case "23503": return new AppError(409, "IN_USE", "This is linked to other records and cannot be changed that way.");
    case "23514": case "22P02": case "22007": case "22008": case "22003":
      return new AppError(400, "INVALID", "Some of the information is not valid. Please check it and try again.");
  }
  console.error(error);
  return new AppError(500, "SERVER_ERROR", "Something went wrong on our side. Please try again.");
}
