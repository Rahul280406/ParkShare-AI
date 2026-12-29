import { describe, expect, test } from "vitest";
import { safeNext } from "@/lib/client";
import { toAppError } from "@/lib/errors";
import { bookingPrice } from "@/lib/format";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { addDays, clock12, clockOf, dateOf, minutesInDay, toInstant, weekdayOf } from "@/lib/time";
import { availabilitySchema, bookingSchema, date, loginSchema, password, registerSchema, spaceSchema, time } from "@/lib/validation";

describe("Indian Standard Time", () => {
  test("converts to and from UTC", () => {
    expect(toInstant("2026-01-05", "09:30")).toBe("2026-01-05T04:00:00.000Z");
    expect(toInstant("2026-01-05", "24:00")).toBe("2026-01-05T18:30:00.000Z");
    expect(dateOf("2026-01-04T19:00:00Z")).toBe("2026-01-05");
    expect(clockOf("2026-01-04T19:00:00Z")).toBe("00:30");
    expect(minutesInDay(toInstant("2026-01-05", "24:00"), "2026-01-05")).toBe(1440);
  });
  test("calendar helpers", () => {
    expect(weekdayOf("2026-01-04")).toBe(0);
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(["00:00", "12:00", "13:30", "24:00"].map(clock12)).toEqual(["12 AM", "12 PM", "1:30 PM", "Midnight"]);
  });
});

test("booking price uses the hourly rate and the daily cap", () => {
  expect(bookingPrice(40, 280, 2.5)).toBe(100);
  expect(bookingPrice(40, 280, 9)).toBe(280);
});

test("password hashes verify and never contain the password", async () => {
  const hash = await hashPassword("Secret123");
  expect(hash).not.toContain("Secret123");
  expect(await verifyPassword("Secret123", hash)).toBe(true);
  expect(await verifyPassword("secret123", hash)).toBe(false);
  expect(await hashPassword("Secret123")).not.toBe(hash); // a new salt every time
});

test("redirects after login stay on this site", () => {
  expect(safeNext("/driver/bookings?x=1")).toBe("/driver/bookings?x=1");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null]) expect(safeNext(bad)).toBeNull();
});

test("database errors become safe messages", () => {
  expect(toAppError({ code: "P0001", message: "SLOT_TAKEN: Taken." })).toMatchObject({ status: 409, code: "SLOT_TAKEN", message: "Taken." });
  expect(toAppError({ code: "23P01" })).toMatchObject({ status: 409, code: "SLOT_TAKEN" });
  expect(toAppError({ code: "42501", message: "permission denied for table bookings" }).message).not.toContain("bookings");
});

describe("validation", () => {
  const space = {
    title: "Covered bay", description: "A covered bay beside the main gate.", address: "12, 1st Main Road", area: "Domlur", city: "Bengaluru", lat: 12.96, lng: 77.63,
    parking_type: "apartment", vehicle_types: ["car"], is_covered: true, security_features: [], amenities: [], price_hourly: "40", price_daily: "250", manual_approval: false,
    availability: [{ weekday: 1, start_time: "09:00", end_time: "18:00" }],
  };
  const ok = (change: object) => spaceSchema.safeParse({ ...space, ...change }).success;
  test("listings", () => {
    expect(ok({})).toBe(true);
    for (const bad of [{ title: "Bay" }, { price_hourly: "-5" }, { price_hourly: "abc" }, { price_daily: 20 }, { lat: 0, lng: 0 }, { vehicle_types: [] }, { parking_type: "helipad" }, { availability: [] }]) expect(ok(bad), JSON.stringify(bad)).toBe(false);
  });
  test("data that passed once passes again: the form sends parsed values to the server", () => {
    const once = spaceSchema.parse(space);
    expect(spaceSchema.parse(once)).toEqual(once);
  });
  test("opening hours", () => {
    const day = { weekday: 1, start_time: "09:00", end_time: "18:00" };
    expect(availabilitySchema.safeParse([day, day]).success).toBe(false);
    expect(availabilitySchema.safeParse([{ ...day, end_time: "09:00" }]).success).toBe(false);
  });
  test("dates, times and accounts", () => {
    expect(date.safeParse("2026-02-30").success).toBe(false);
    expect(time.safeParse("09:15").success).toBe(false);
    expect(password.safeParse("short1").success).toBe(false);
    expect(password.safeParse("longenough").success).toBe(false);
    expect(loginSchema.parse({ email: " A@B.co ", password: "x" }).email).toBe("a@b.co");
    expect(registerSchema.safeParse({ fullName: "Eve", email: "e@e.co", password: "Passw0rd", role: "admin" }).success).toBe(false);
    expect(bookingSchema.safeParse({ space_id: crypto.randomUUID(), date: "2026-01-05", start: "12:00", end: "10:00", vehicle: "car", vehicle_number: "KA01AB1234", expected_total: 1 }).success).toBe(false);
  });
});
