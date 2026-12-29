import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const rupees = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });

/** Straight-line distance, always labelled as such where it is shown. */
export const km = (n: number) => (n < 1 ? `${Math.max(10, Math.round(n * 100) * 10)} m` : `${n.toFixed(1)} km`);

/** Same rule as booking_price() in the database, for showing a price before booking. */
export const bookingPrice = (hourly: number, daily: number, hours: number) =>
  Math.min(Math.round(hourly * hours * 100) / 100, daily);

export const photoUrl = (path: string) => {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base}/storage/v1/object/public/parking-photos/${path}` : `/api/uploads/${path}`;
};
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
