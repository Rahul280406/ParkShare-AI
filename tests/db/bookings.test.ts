import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { Database } from "@/db/client";
import { BOOK, addSpace, addUser, as, at, freshDatabase } from "./helpers";

let db: Database, drop: () => Promise<unknown>;
let owner: string, d1: string, d2: string, space: string;
beforeAll(async () => {
  ({ db, drop } = await freshDatabase());
  owner = await addUser(db, "Owner", "owner"); d1 = await addUser(db, "Asha", "driver"); d2 = await addUser(db, "Bala", "driver");
});
afterAll(() => drop?.());
beforeEach(async () => { space = await addSpace(db, owner); });

const book = (user: string, from: number, to: number, opts: { days?: number; total?: number | null; space?: string } = {}) =>
  as(db, user)<{ id: string }>(BOOK, [opts.space ?? space, at(from, opts.days), at(to, opts.days), opts.total ?? null]).then((r) => r[0].id);
const get = async (id: string) => (await db.query<Record<string, unknown>>("select * from bookings where id = $1", [id]))[0];

describe("booking rules", () => {
  test("a valid booking is confirmed with the price computed by the database", async () => {
    const b = await get(await book(d1, 10, 12.5, { total: 100 }));
    expect(b).toMatchObject({ status: "confirmed", total_amount: 100, payment_status: "simulated_paid" });
    expect((await get(await book(d1, 9, 18, { days: 4 }))).total_amount).toBe(200); // daily cap
  });
  test("a wrong displayed price is refused", () => expect(book(d1, 10, 12, { total: 1 })).rejects.toThrow("PRICE_CHANGED"));

  // NewStart < ExistingEnd AND NewEnd > ExistingStart, with 11:00 to 14:00 booked
  test.each([[11, 14, true], [10, 12, true], [13, 15, true], [12, 13, true], [10, 15, true], [9, 11, false], [14, 16, false]])("booking %d to %d overlaps: %s", async (a, b, overlaps) => {
    await book(d1, 11, 14);
    if (overlaps) await expect(book(d2, a, b)).rejects.toThrow("SLOT_TAKEN"); else expect(await book(d2, a, b)).toBeTruthy();
  });
  test("the constraint refuses an overlap even without our functions", async () => {
    await book(d1, 11, 14);
    await expect(db.query(`insert into bookings (space_id, driver_id, start_at, end_at, vehicle_type, status, price_hourly, price_daily, total_amount)
      values ($1, $2, $3, $4, 'car', 'confirmed', 40, 200, 40)`, [space, d2, at(13), at(15)])).rejects.toMatchObject({ code: "23P01" });
  });
  test("other spaces, other days and cancelled bookings do not conflict", async () => {
    const id = await book(d1, 11, 14);
    expect(await book(d2, 11, 14, { days: 4 })).toBeTruthy();
    expect(await book(d2, 11, 14, { space: await addSpace(db, owner) })).toBeTruthy();
    await as(db, d1)("select cancel_booking($1)", [id]);
    expect(await book(d2, 11, 14)).toBeTruthy();
  });
  test("the opening hours must cover the whole time", async () => {
    await expect(book(d1, 8, 10)).rejects.toThrow("UNAVAILABLE");
    await expect(book(d1, 17, 19)).rejects.toThrow("UNAVAILABLE");
    await db.query("delete from parking_availability where space_id = $1", [space]);
    await expect(book(d1, 10, 11)).rejects.toThrow("UNAVAILABLE");
  });
  test("a window until midnight can be booked to the end of the day", async () => {
    await db.query("update parking_availability set end_time = '24:00' where space_id = $1", [space]);
    expect(await book(d1, 22, 24)).toBeTruthy();
    await expect(book(d1, 23, 25)).rejects.toThrow("UNAVAILABLE");
  });
  test("impossible times are refused", async () => {
    await expect(book(d1, 12, 10)).rejects.toThrow("INVALID");
    await expect(book(d1, 10, 12, { days: -1 })).rejects.toThrow("INVALID");
    await expect(book(d1, 10, 12, { days: 95 })).rejects.toThrow("INVALID");
    await expect(book(d1, 10.25, 12)).rejects.toThrow("INVALID");
  });
  test("vehicle type and listing status are checked", async () => {
    await expect(as(db, d1)("select create_booking($1, $2, $3, 'van', 'KA01', null)", [space, at(10), at(11)])).rejects.toThrow("INVALID");
    await db.query("update parking_spaces set status = 'inactive' where id = $1", [space]);
    await expect(book(d1, 10, 11)).rejects.toThrow("NOT_FOUND");
  });
  test("only drivers can book", () => expect(book(owner, 10, 11)).rejects.toThrow("FORBIDDEN"));
});

describe("approval, cancellation and completion", () => {
  test("approving one request declines the ones it overlaps", async () => {
    const s = await addSpace(db, owner, { manual: true });
    const a = await book(d1, 10, 12, { space: s }), b = await book(d2, 11, 13, { space: s }), c = await book(d2, 14, 15, { space: s });
    expect((await get(a)).status).toBe("pending");
    await expect(as(db, d1)("select decide_booking($1, true)", [a])).rejects.toThrow("NOT_FOUND");
    await as(db, owner)("select decide_booking($1, true)", [a]);
    expect([(await get(a)).status, (await get(b)).status, (await get(c)).status]).toEqual(["confirmed", "rejected", "pending"]);
    expect((await get(b)).refund_amount).toBe((await get(b)).total_amount);
    await expect(as(db, owner)("select decide_booking($1, false)", [a])).rejects.toThrow("already been handled");
  });
  test("refund: full until 2 hours before, then half; full when the owner cancels", async () => {
    const early = await book(d1, 10, 12);
    await as(db, d1)("select cancel_booking($1, 'Plans changed')", [early]);
    expect(await get(early)).toMatchObject({ status: "cancelled", refund_amount: 80, payment_status: "simulated_refund" });
    const shift = (id: string) => db.query("update bookings set start_at = now() + interval '90 minutes', end_at = now() + interval '210 minutes' where id = $1", [id]);
    const late = await book(d1, 10, 12); await shift(late);
    await as(db, d1)("select cancel_booking($1)", [late]);
    expect(await get(late)).toMatchObject({ refund_amount: 40, payment_status: "simulated_partial_refund" });
    const byOwner = await book(d1, 10, 12); await shift(byOwner);
    await as(db, owner)("select cancel_booking($1, 'Repairs')", [byOwner]);
    expect((await get(byOwner)).refund_amount).toBe(80);
  });
  test("strangers cannot cancel, and nobody can after the start or twice", async () => {
    const id = await book(d1, 10, 12);
    await expect(as(db, d2)("select cancel_booking($1)", [id])).rejects.toThrow("NOT_FOUND");
    await db.query("update bookings set start_at = now() - interval '10 minutes', end_at = now() + interval '1 hour' where id = $1", [id]);
    await expect(as(db, d1)("select cancel_booking($1)", [id])).rejects.toThrow("after it has started");
    const other = await book(d1, 10, 12);
    await as(db, d1)("select cancel_booking($1)", [other]);
    await expect(as(db, d1)("select cancel_booking($1)", [other])).rejects.toThrow("no longer be cancelled");
  });
  test("finished bookings complete, unanswered requests expire, and only completed ones can be reviewed", async () => {
    const id = await book(d1, 10, 12), s = await addSpace(db, owner, { manual: true }), p = await book(d1, 10, 12, { space: s });
    const review = () => as(db, d1)("insert into reviews (booking_id, space_id, driver_id, rating) values ($1, $2, $3, 5) returning id", [id, space, d1]);
    await expect(review()).rejects.toThrow();
    await db.query("update bookings set start_at = now() - interval '3 hours', end_at = now() - interval '1 hour' where id in ($1, $2)", [id, p]);
    await as(db, d1)("select refresh_booking_statuses()");
    expect([(await get(id)).status, (await get(p)).status]).toEqual(["completed", "rejected"]);
    expect(await review()).toHaveLength(1);
    await expect(review()).rejects.toThrow(); // one review per booking
  });
  test("a space with upcoming bookings cannot be deleted; one with history is archived", async () => {
    const id = await book(d1, 10, 12);
    await expect(as(db, owner)("select delete_space($1)", [space])).rejects.toThrow("HAS_BOOKINGS");
    await as(db, d1)("select cancel_booking($1)", [id]);
    expect((await as(db, owner)("select delete_space($1) as r", [space]))[0].r).toBe("archived");
    expect((await as(db, owner)("select delete_space($1) as r", [await addSpace(db, owner)]))[0].r).toBe("deleted");
  });
});

describe("search", () => {
  test("distance, availability and the free gap around the requested time", async () => {
    const s = await addSpace(db, owner, { lat: 13.2, lng: 77.9 });
    await book(d1, 9, 10, { space: s }); await book(d1, 15, 16, { space: s });
    const search = (a: number, b: number) => as(db, null)<Record<string, unknown>>("select * from search_spaces(13.2, 77.91, 5, $1, $2, 'car')", [at(a), at(b)]);
    const [r] = await search(11, 13);
    expect(r.id).toBe(s);
    expect(r.distance_km).toBeCloseTo(1.083, 1);
    expect(r).toMatchObject({ is_available: true, free_from: at(10), free_until: at(15) });
    expect((await search(14, 16))[0]).toMatchObject({ is_available: false, has_conflict: true });
    expect((await search(17, 19))[0]).toMatchObject({ is_available: false, has_conflict: false });
    expect(await as(db, null)("select * from search_spaces(13.2, 77.91, 5, null, null, 'van')")).toHaveLength(0);
    expect(await as(db, null)("select * from search_spaces(13.2, 77.91, 1)")).toHaveLength(0);
  });
});

// Needs several connections at once, so it runs only against a real PostgreSQL server.
test.skipIf(!process.env.TEST_DATABASE_URL)("60 simultaneous attempts on one slot give exactly one booking", async () => {
  const drivers = await Promise.all(Array.from({ length: 60 }, (_, i) => addUser(db, `Race${i}`, "driver")));
  const results = await Promise.allSettled(drivers.map((d, i) => book(d, 10 + (i % 3) * 0.5, 13 + (i % 2))));
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  for (const r of results) if (r.status === "rejected") expect(String(r.reason)).toContain("SLOT_TAKEN");
  expect((await db.query("select 1 from bookings where space_id = $1", [space])).length).toBe(1);
});
