import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { Database } from "@/db/client";
import { BOOK, addSpace, addUser, as, at, freshDatabase } from "./helpers";

// These tests talk to the database directly, as an attacker with the public
// Supabase key could. They pass only if the database protects itself.
let db: Database, drop: () => Promise<unknown>;
let o1: string, o2: string, d1: string, d2: string, admin: string, s1: string, s2: string, booking: string;
beforeAll(async () => {
  ({ db, drop } = await freshDatabase());
  o1 = await addUser(db, "Olive", "owner"); o2 = await addUser(db, "Omar", "owner");
  d1 = await addUser(db, "Dev", "driver"); d2 = await addUser(db, "Divya", "driver"); admin = await addUser(db, "Ada", "driver");
  await db.query("update profiles set role = 'admin' where id = $1", [admin]);
  s1 = await addSpace(db, o1); s2 = await addSpace(db, o2);
  booking = (await as(db, d1)<{ id: string }>(BOOK, [s1, at(10), at(12), null]))[0].id;
});
afterAll(() => drop?.());
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: "42501" });

test("signing up can never create an administrator", async () => {
  const id = await addUser(db, "Eve", "admin");
  expect((await db.query("select role from profiles where id = $1", [id]))[0].role).toBe("driver");
});

describe("visitors", () => {
  test("see listings but not people, addresses or bookings", async () => {
    expect(await as(db, null)("select id from parking_spaces")).toHaveLength(2);
    for (const t of ["profiles", "parking_space_private", "bookings", "notifications", "reports", "saved_parking"]) await denied(as(db, null)(`select * from ${t}`));
  });
  test("public names hide the family name and the email", async () => {
    const [p] = await as(db, null)("select * from public_profiles where id = $1", [d1]);
    expect(p.display_name).toBe("Dev T.");
    expect(Object.keys(p)).not.toContain("email");
  });
  test("public coordinates are rounded", async () => {
    const [s] = await as(db, null)("select approx_lat, approx_lng from parking_spaces where id = $1", [s1]);
    expect(s).toEqual({ approx_lat: 12.96, approx_lng: 77.639 });
  });
  test("cannot call member or administrator functions", async () => {
    await denied(as(db, null)("select cancel_booking($1)", [booking]));
    await denied(as(db, null)("select admin_set_user_status($1, 'suspended')", [d1]));
  });
});

describe("members", () => {
  test("read only their own profile", async () => expect((await as(db, d1)("select id from profiles")).map((r) => r.id)).toEqual([d1]));
  test("cannot promote, verify or reactivate themselves", async () => {
    for (const set of ["role = 'admin'", "verification_status = 'verified'", "status = 'active'", "is_demo = true"]) await denied(as(db, o1)(`update profiles set ${set} where id = $1`, [o1]));
    await expect(as(db, d1)("select admin_set_verification($1, true)", [o1])).rejects.toThrow("FORBIDDEN");
  });
  test("cannot write bookings directly", async () => {
    await denied(as(db, d1)("update bookings set total_amount = 1"));
    await denied(as(db, d1)("delete from bookings"));
    await denied(as(db, d1)("insert into bookings (space_id) values ($1)", [s1]));
  });
  test("cannot call internal helpers or read password hashes", async () => {
    await denied(as(db, d1)("select private.do_cancel($1, false, '')", [booking]));
    await denied(as(db, d1)("select private.notify($1, 'x', 'x', 'x')", [d2]));
    await denied(as(db, d1)("select * from auth.users"));
  });
  test("a booking is visible to its driver, its owner and administrators only", async () => {
    const count = async (u: string) => (await as(db, u)("select id from bookings")).length;
    expect([await count(d1), await count(o1), await count(admin), await count(d2), await count(o2)]).toEqual([1, 1, 1, 0, 0]);
  });
  test("the exact address opens only with a confirmed booking", async () => {
    const see = async (u: string) => (await as(db, u)("select address from parking_space_private where space_id = $1", [s1])).length;
    expect([await see(d1), await see(o1), await see(admin), await see(d2), await see(o2)]).toEqual([1, 1, 1, 0, 0]);
    const manual = await addSpace(db, o1, { manual: true });
    await as(db, d2)(BOOK, [manual, at(10), at(12), null]);
    expect(await as(db, d2)("select * from parking_space_private where space_id = $1", [manual])).toHaveLength(0);
  });
  test("saved parking, notifications and reports are private", async () => {
    await as(db, d1)("insert into saved_parking (driver_id, space_id) values ($1, $2)", [d1, s2]);
    await denied(as(db, d2)("insert into saved_parking (driver_id, space_id) values ($1, $2)", [d1, s1]));
    expect(await as(db, d2)("select * from saved_parking")).toHaveLength(0);
    expect(await as(db, d2)("select * from notifications where user_id = $1", [d1])).toHaveLength(0);
    await as(db, d1)("insert into reports (reporter_id, category, subject, details) values ($1, 'user', 'Private', 'Ten characters here')", [d1]);
    await denied(as(db, d2)("insert into reports (reporter_id, category, subject, details) values ($1, 'user', 'Forged', 'Ten characters here')", [d1]));
    expect(await as(db, d2)("select * from reports")).toHaveLength(0);
    expect(await as(db, admin)("select * from reports")).toHaveLength(1);
  });
});

describe("owners", () => {
  test("cannot change another owner's listing, hours, photos or address", async () => {
    expect(await as(db, o2)("update parking_spaces set title = 'Hijacked' where id = $1 returning id", [s1])).toHaveLength(0);
    expect(await as(db, o2)("update parking_space_private set address = 'Somewhere else' where space_id = $1 returning space_id", [s1])).toHaveLength(0);
    expect(await as(db, o2)("delete from parking_availability where space_id = $1 returning space_id", [s1])).toHaveLength(0);
    await denied(as(db, o2)("insert into parking_photos (space_id, path) values ($1, 'x')", [s1]));
    await expect(as(db, o2)("select delete_space($1)", [s1])).rejects.toThrow("NOT_FOUND");
  });
  test("cannot create a listing for someone else, and drivers cannot create any", async () => {
    const sql = "insert into parking_spaces (owner_id, title, description, area, parking_type, vehicle_types, price_hourly, price_daily) values ($1, 'New space', 'Long enough description here.', 'Domlur', 'garage', '{car}', 10, 50)";
    await as(db, o1)(sql, [o1]);
    await denied(as(db, o2)(sql, [o1]));
    await denied(as(db, d1)(sql, [d1]));
  });
  test("cannot lift an administrator's suspension", async () => {
    await as(db, admin)("select admin_set_space_status($1, 'suspended', 'Reported twice')", [s2]);
    await expect(as(db, o2)("update parking_spaces set status = 'active' where id = $1", [s2])).rejects.toThrow("FORBIDDEN");
    expect(await as(db, d1)("select id from parking_spaces where id = $1", [s2])).toHaveLength(0);
    await as(db, admin)("select admin_set_space_status($1, 'active')", [s2]);
  });
});

test("suspending a member cancels upcoming bookings with a full refund and blocks new ones", async () => {
  const victim = await addUser(db, "Sam", "driver");
  const [{ id }] = await as(db, victim)<{ id: string }>(BOOK, [s2, at(10), at(12), null]);
  await expect(as(db, d1)("select admin_set_user_status($1, 'suspended', 'x')", [victim])).rejects.toThrow("FORBIDDEN");
  await as(db, admin)("select admin_set_user_status($1, 'suspended', 'Fake plates')", [victim]);
  expect((await db.query("select status, refund_amount from bookings where id = $1", [id]))[0]).toEqual({ status: "cancelled", refund_amount: 80 });
  await expect(as(db, victim)(BOOK, [s2, at(14), at(15), null])).rejects.toThrow("FORBIDDEN");
  await expect(as(db, admin)("select admin_set_user_status($1, 'suspended')", [admin])).rejects.toThrow("INVALID");
});

test("input is treated as data, not as SQL", async () => {
  await as(db, d1)("update profiles set full_name = $2 where id = $1", [d1, "'); drop table bookings; --"]);
  expect((await db.query("select full_name from profiles where id = $1", [d1]))[0].full_name).toBe("'); drop table bookings; --");
  expect(await db.query("select 1 from bookings limit 1")).toHaveLength(1);
});
