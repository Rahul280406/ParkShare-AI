import { z } from "zod";
import { AMENITIES, OWNER_TYPES, PARKING_TYPES, PREFERENCES, REPORT_CATEGORIES, SECURITY, VEHICLES, keys } from "./constants";
import { minutesOf, toInstant } from "./time";

// The same schemas check forms in the browser and requests on the server.
// The database has its own constraints as the last line of defence.
const text = (min: number, max: number, what: string) =>
  z.string().trim().min(min, `${what} needs at least ${min} characters.`).max(max, `${what} can have at most ${max} characters.`);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).nullish().transform((v) => v || null);

export const time = z.string().regex(/^(([01]\d|2[0-3]):[03]0|24:00)$/, "Choose a time on the hour or half hour.");
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.").refine((d) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d);
}, "Choose a valid date.");
const lat = z.coerce.number({ error: "Enter a latitude." }).min(-90).max(90);
const lng = z.coerce.number({ error: "Enter a longitude." }).min(-180).max(180);
export const uuid = z.uuid("That id is not valid.");

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(200));
export const password = z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.").regex(/\d/, "Include at least one number.");

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) });
export const registerSchema = z.object({
  fullName: text(2, 80, "Your name"), email, password, role: z.enum(["driver", "owner"]),
});
export const profileSchema = z.object({
  full_name: text(2, 80, "Your name"),
  phone: z.string().trim().regex(/^[0-9+ -]{8,16}$/, "Enter a valid phone number.").or(z.literal("")).nullish().transform((v) => v || null),
  owner_type: z.enum(keys(OWNER_TYPES)).optional(),
  pref_profile: z.enum(keys(PREFERENCES)).optional(),
  pref_vehicle: z.enum(keys(VEHICLES)).optional(),
  pref_max_price: z.preprocess((v) => (v === "" || v == null ? null : v),
    z.coerce.number({ error: "Enter a price." }).min(1, "Enter at least ₹1.").max(5000, "Enter at most ₹5,000.").nullable()).optional(),
});

export const availabilitySchema = z.array(z.object({ weekday: z.number().int().min(0).max(6), start_time: time, end_time: time })
  .refine((a) => minutesOf(a.end_time) > minutesOf(a.start_time), { message: "Closing time must be after opening time.", path: ["end_time"] }))
  .min(1, "Choose at least one day.").max(7)
  .refine((l) => new Set(l.map((a) => a.weekday)).size === l.length, "Each day can appear only once.");

const spaceFields = {
  title: text(5, 90, "The title"),
  description: text(20, 1500, "The description"),
  address: text(10, 300, "The address"),
  area: text(2, 80, "The locality"),
  city: text(2, 60, "The city"),
  lat, lng,
  access_instructions: optionalText(500),
  parking_type: z.enum(keys(PARKING_TYPES)),
  vehicle_types: z.array(z.enum(keys(VEHICLES))).min(1, "Choose at least one vehicle type."),
  is_covered: z.boolean(),
  security_features: z.array(z.enum(keys(SECURITY))),
  amenities: z.array(z.enum(keys(AMENITIES))),
  price_hourly: z.coerce.number({ error: "Enter an hourly price." }).min(1, "Enter at least ₹1.").max(5000, "Enter at most ₹5,000.").multipleOf(0.01),
  price_daily: z.coerce.number({ error: "Enter a daily price." }).min(1, "Enter at least ₹1.").max(50000, "Enter at most ₹50,000.").multipleOf(0.01),
  manual_approval: z.boolean(),
  restrictions: optionalText(500),
};
export const spaceSchema = z.object({ ...spaceFields, availability: availabilitySchema })
  .refine((s) => s.price_daily >= s.price_hourly, { message: "The daily price cannot be lower than the hourly price.", path: ["price_daily"] })
  .refine((s) => s.lat > 6 && s.lat < 37.5 && s.lng > 68 && s.lng < 97.5, { message: "Choose a location in India.", path: ["lat"] });
export type SpaceInput = z.output<typeof spaceSchema>;
export type SpaceForm = z.input<typeof spaceSchema>;

const slot = { date, start: time, end: time };
const endAfterStart = (s: { start: string; end: string }) => minutesOf(s.end) > minutesOf(s.start);
const endMessage = { message: "The end time must be after the start time.", path: ["end"] };

export const searchSchema = z.object({
  lat, lng, ...slot,
  vehicle: z.enum(keys(VEHICLES)).default("car"),
  maxDistance: z.coerce.number().min(0.5).max(25).default(5),
  maxPrice: z.coerce.number().min(1).max(5000).optional(),
  covered: z.boolean().default(false),
  security: z.array(z.enum(keys(SECURITY))).default([]),
  amenities: z.array(z.enum(keys(AMENITIES))).default([]),
  preference: z.enum(keys(PREFERENCES)).default("best"),
  weights: z.object({
    distance: z.number().min(0).max(100), price: z.number().min(0).max(100),
    availability: z.number().min(0).max(100), quality: z.number().min(0).max(100),
  }).refine((w) => w.distance + w.price + w.availability + w.quality > 0, "At least one weight must be above zero.").optional(),
}).refine(endAfterStart, endMessage)
  .refine((s) => new Date(toInstant(s.date, s.start)).getTime() > Date.now(), { message: "Choose a start time in the future.", path: ["start"] });
export type SearchInput = z.output<typeof searchSchema>;

export const bookingSchema = z.object({
  space_id: uuid, ...slot, vehicle: z.enum(keys(VEHICLES)),
  vehicle_number: z.string().trim().toUpperCase().regex(/^[A-Z0-9 -]{4,15}$/, "Enter the number on your plate, for example KA 01 AB 1234."),
  expected_total: z.number().positive(),
}).refine(endAfterStart, endMessage);

export const reviewSchema = z.object({
  booking_id: uuid, rating: z.number().int().min(1, "Choose a rating.").max(5), comment: optionalText(1000),
});
export const reportSchema = z.object({
  category: z.enum(keys(REPORT_CATEGORIES)),
  space_id: uuid.optional(), booking_id: uuid.optional(),
  contact_name: optionalText(80),
  contact_email: email.or(z.literal("")).nullish().transform((v) => v || null),
  subject: text(3, 120, "The subject"), details: text(10, 2000, "The message"),
});
export const reasonSchema = z.object({ reason: optionalText(300) });
