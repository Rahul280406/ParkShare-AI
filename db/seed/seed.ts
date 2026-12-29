import type { Database } from "../client";
import { hashPassword } from "../../lib/auth/password";
import spaces from "./spaces.json";

/*
 * DEMONSTRATION DATA. The people, listings, prices, bookings and reviews below
 * are invented. Every listing and profile is stored with is_demo = true, and the
 * interface shows a "Demo" label wherever they appear.
 */
export const DEMO_PASSWORD = "ParkShare123";
const OWNERS = [
  ["owner@parkshare.test", "Ananya Rao", "individual", "verified"],
  ["owner2@parkshare.test", "Lakeview Residents Association", "apartment_community", "verified"],
  ["owner3@parkshare.test", "Northgate Offices", "office", "verified"],
  ["owner4@parkshare.test", "Imran Sheikh", "individual", "pending"],
  ["owner5@parkshare.test", "Corner Plaza", "commercial", "unverified"],
] as const;
const DRIVERS = [
  ["driver@parkshare.test", "Rahul Menon"], ["driver2@parkshare.test", "Sneha Kulkarni"],
  ["driver3@parkshare.test", "Vikram Shetty"], ["driver4@parkshare.test", "Farah Khan"],
  ["driver5@parkshare.test", "Joseph Dsouza"],
] as const;
const COMMENTS: Record<number, string[]> = {
  5: ["Exactly as described and easy to find.", "Guard was helpful and the bay was free when I arrived.", "Saved me twenty minutes of circling."],
  4: ["Good spot. The entrance is a little hard to see at night.", "Clean and well lit. Slightly tight for a sedan.", "Convenient location, will book again."],
  3: ["Fine for a few hours, but the lane is narrow.", "The gate took a while to open."],
};
const VEHICLE = { b: "two_wheeler", c: "car", s: "suv", v: "van" } as const;
const OWNER_FOR: Record<string, number[]> = {
  driveway: [0, 3], garage: [0, 3], apartment: [1], office: [2], commercial: [4], open_lot: [4, 3],
};

/** A small repeatable random generator, so every install gets the same data. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type CreateUser = (u: { email: string; fullName: string; role: string }) => Promise<string>;

/** Fills an empty database. Does nothing when demo data is already there. */
export async function seed(db: Database, createUser?: CreateUser): Promise<boolean> {
  const [{ n }] = await db.query<{ n: number }>("select count(*) as n from profiles where is_demo");
  if (n > 0) return false;

  const hash = createUser ? "" : await hashPassword(DEMO_PASSWORD);
  const users = [
    { email: "admin@parkshare.test", fullName: "Demo Administrator", role: "admin" },
    ...OWNERS.map(([email, fullName]) => ({ email, fullName, role: "owner" })),
    ...DRIVERS.map(([email, fullName]) => ({ email, fullName, role: "driver" })),
  ];
  const external = new Map<string, string>();
  if (createUser) for (const u of users) external.set(u.email, await createUser(u));

  await db.transaction(async (q) => {
    const ids: string[] = [];
    for (const u of users) {
      const id = external.get(u.email) ?? (await q.query<{ id: string }>(
        "insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, $2, $3) returning id",
        [u.email, hash, JSON.stringify({ full_name: u.fullName, role: u.role })]))[0].id;
      await q.query("update profiles set is_demo = true, role = $2, full_name = $3, created_at = now() - interval '7 months' where id = $1", [id, u.role, u.fullName]);
      ids.push(id);
    }
    const owners = ids.slice(1, 1 + OWNERS.length), drivers = ids.slice(1 + OWNERS.length);
    for (const [i, [, , type, verification]] of OWNERS.entries()) {
      await q.query("update profiles set owner_type = $2, verification_status = $3, verification_note = $4 where id = $1",
        [owners[i], type, verification, verification === "pending" ? "I own the houses on both lots. I can show the property tax receipt." : null]);
    }

    const rand = random(2026);
    const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];

    for (const [i, row] of (spaces as unknown as Row[]).entries()) {
      const [title, area, lat, lng, type, vehicles, covered, security, amenities, hourly, daily, manual, schedule, description] = row;
      const owner = owners[pick(OWNER_FOR[type])];
      const [{ id }] = await q.query<{ id: string }>(
        `insert into parking_spaces (owner_id, title, description, area, parking_type, vehicle_types, is_covered, security_features,
                                     amenities, price_hourly, price_daily, manual_approval, is_demo, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true, now() - interval '6 months' + make_interval(days => $13)) returning id`,
        [owner, title, description, area, type, vehicles.split(",").map((v) => VEHICLE[v as keyof typeof VEHICLE]), covered === "1",
          security ? security.split(",") : [], amenities ? amenities.split(",") : [], hourly, daily, manual === 1, i]);
      await q.query("insert into parking_space_private (space_id, address, lat, lng, access_instructions) values ($1, $2, $3, $4, $5)",
        [id, `Demo address ${i + 1}, ${area}, Bengaluru, Karnataka`, lat, lng, "Demo listing: show your booking reference at the entrance."]);

      const [, days, from, to] = /^(wd|we|all)(\d+)-(\d+)$/.exec(schedule)!;
      const weekdays = days === "wd" ? [1, 2, 3, 4, 5] : days === "we" ? [0, 6] : [0, 1, 2, 3, 4, 5, 6];
      for (const d of weekdays) await q.query("insert into parking_availability (space_id, weekday, start_time, end_time) values ($1, $2, $3, $4)", [id, d, `${from}:00`, `${to}:00`]);

      // Past bookings over five months, plus a few in the coming week.
      const popularity = 0.25 + rand() * 0.75;
      for (let offset = -150; offset <= 7; offset++) {
        if (rand() > 0.16 * popularity) continue;
        const open = Number(from), close = Number(to);
        const length = Math.min(2 + Math.floor(rand() * 6), close - open);
        const begin = open + Math.floor(rand() * (close - open - length + 1));
        const driver = pick(drivers), vehicle = VEHICLE[pick(vehicles.split(",")) as keyof typeof VEHICLE];
        const plate = `KA ${String(1 + Math.floor(rand() * 5)).padStart(2, "0")} MX ${1000 + Math.floor(rand() * 8999)}`;
        const cancelled = rand() < 0.07;
        const rating = pick([5, 5, 5, 4, 4, 4, 3]);
        const comment = pick(COMMENTS[rating]);
        const leavesReview = rand() < 0.55;
        // The day must be one on which the space is open; today is skipped.
        const [b] = await q.query<{ id: string; status: string }>(
          `insert into bookings (space_id, driver_id, start_at, end_at, vehicle_type, vehicle_number, status, price_hourly, price_daily,
                                 total_amount, refund_amount, payment_status, cancelled_at, created_at)
           select $1, $2, s, e, $3, $4,
                  case when $5::boolean then 'cancelled' when e < now() then 'completed' when $12::boolean then 'pending' else 'confirmed' end,
                  $6::numeric, $7::numeric, booking_price($6::numeric, $7::numeric, s, e),
                  case when $5 then booking_price($6::numeric, $7::numeric, s, e) else 0 end,
                  case when $5 then 'simulated_refund' else 'simulated_paid' end, case when $5 then s - interval '1 day' end, least(s, now()) - interval '2 days'
             from (select (d + make_interval(hours => $8)) at time zone 'Asia/Kolkata' as s, (d + make_interval(hours => $9)) at time zone 'Asia/Kolkata' as e, d
                     from (select date_trunc('day', now() at time zone 'Asia/Kolkata') + make_interval(days => $10) as d) x) t
            where extract(dow from d)::int = any ($11::int[]) and $10 <> 0
           returning id, status`,
          [id, driver, vehicle, plate, cancelled, hourly, daily, begin, begin + length, offset, weekdays, manual === 1]);
        if (b?.status === "completed" && leavesReview) {
          await q.query(`insert into reviews (booking_id, space_id, driver_id, rating, comment, created_at)
                         select id, space_id, driver_id, $2, $3, end_at + interval '3 hours' from bookings where id = $1`, [b.id, rating, comment]);
        }
      }
    }

    const [reported] = await q.query<{ id: string }>("select id from parking_spaces where title = 'Neeladri Road open lot'");
    await q.query(`insert into reports (reporter_id, category, space_id, subject, details) values
      ($1, 'listing', $2, 'Entrance is hard to find', 'The pin seems to be on the wrong side of the road. I had to call for directions.')`, [drivers[1], reported.id]);
    await q.query(`insert into reports (contact_name, contact_email, category, subject, details) values
      ('Demo Visitor', 'visitor@parkshare.test', 'support', 'Can a housing society join?', 'We have 14 unused bays on weekdays and would like to know how to list them together.')`);
    await q.query("insert into notifications (user_id, title, body, link) select id, 'Welcome to ParkShare', 'This is a demo account with sample bookings.', null from profiles where is_demo");
    const [{ id: savedId }] = await q.query<{ id: string }>("select id from parking_spaces where title = 'Metro-side bay, CMH Road'");
    await q.query("insert into saved_parking (driver_id, space_id) values ($1, $2)", [drivers[0], savedId]);
  });
  return true;
}
type Row = [string, string, number, number, string, string, string, string, string, number, number, number, string, string];
