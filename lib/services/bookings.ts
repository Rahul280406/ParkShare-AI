import "server-only";
import { asUser } from "@/lib/db";
import { toInstant } from "@/lib/time";
import type { Booking, Profile, Review } from "@/lib/types";
import type { z } from "zod";
import type { bookingSchema, reviewSchema } from "@/lib/validation";

const SELECT = `
  select b.*, s.title, s.area, s.parking_type, s.is_covered, s.is_demo,
         (select path from parking_photos p where p.space_id = s.id order by position, created_at limit 1) as photo,
         d.display_name as driver_name, o.display_name as owner_name,
         exists (select 1 from reviews r where r.booking_id = b.id) as reviewed
    from bookings b join parking_spaces s on s.id = b.space_id
    join public_profiles d on d.id = b.driver_id join public_profiles o on o.id = s.owner_id`;

/** Bookings this member may see: their own, or those on their spaces. RLS enforces it. */
export const listBookings = (user: Profile) =>
  asUser(user.id, async (q) => {
    await q.query("select refresh_booking_statuses()");
    const mine = user.role === "driver" ? "b.driver_id = $1" : user.role === "owner" ? "s.owner_id = $1" : "$1::uuid is not null";
    return q.query<Booking>(`${SELECT} where ${mine} order by b.start_at desc limit 500`, [user.id]);
  });

export const getBooking = (user: Profile, id: string) =>
  asUser(user.id, async (q) => {
    await q.query("select refresh_booking_statuses()");
    return (await q.query<Booking>(`${SELECT} where b.id = $1`, [id]))[0] ?? null;
  });

export const createBooking = (userId: string, b: z.output<typeof bookingSchema>) =>
  asUser(userId, async (q) => (await q.query<{ id: string }>(
    "select create_booking($1, $2, $3, $4, $5, $6) as id",
    [b.space_id, toInstant(b.date, b.start), toInstant(b.date, b.end), b.vehicle, b.vehicle_number, b.expected_total]))[0].id);

export const cancelBooking = (userId: string, id: string, reason: string | null) =>
  asUser(userId, (q) => q.query("select cancel_booking($1, $2)", [id, reason]));
export const decideBooking = (userId: string, id: string, approve: boolean, reason: string | null) =>
  asUser(userId, (q) => q.query("select decide_booking($1, $2, $3)", [id, approve, reason]));

export const createReview = (userId: string, r: z.output<typeof reviewSchema>) =>
  asUser(userId, (q) => q.query(
    `insert into reviews (booking_id, space_id, driver_id, rating, comment)
     select id, space_id, $2, $3, $4 from bookings where id = $1 returning id`, [r.booking_id, userId, r.rating, r.comment]));

export const listOwnerReviews = (ownerId: string) =>
  asUser(ownerId, (q) => q.query<Review>(
    `select r.id, r.rating, r.comment, r.created_at, p.display_name as author, p.is_demo, s.title
       from reviews r join parking_spaces s on s.id = r.space_id join public_profiles p on p.id = r.driver_id
      where s.owner_id = $1 order by r.created_at desc`, [ownerId]));

// ----------------------------------------------------------------- earnings
export interface Earnings {
  total: number; upcoming: number; hours: number; bookings: number;
  months: { month: string; amount: number }[];
  spaces: { id: string; title: string; amount: number; hours: number; bookings: number }[];
}
/** Money kept = amount paid minus refunds. All payments are simulated. */
export const getEarnings = (ownerId: string): Promise<Earnings> =>
  asUser(ownerId, async (q) => {
    await q.query("select refresh_booking_statuses()");
    const from = "from bookings b join parking_spaces s on s.id = b.space_id where s.owner_id = $1";
    const [t] = await q.query<Omit<Earnings, "months" | "spaces">>(
      `select coalesce(sum(total_amount - refund_amount) filter (where b.status in ('completed', 'cancelled')), 0) as total,
              coalesce(sum(total_amount) filter (where b.status = 'confirmed'), 0) as upcoming,
              coalesce(sum(extract(epoch from end_at - start_at) / 3600) filter (where b.status = 'completed'), 0) as hours,
              count(*) filter (where b.status = 'completed') as bookings ${from}`, [ownerId]);
    const months = await q.query<{ month: string; amount: number }>(
      `select to_char(m, 'YYYY-MM') as month, coalesce(sum(e.amount), 0) as amount
         from generate_series(date_trunc('month', now() at time zone 'Asia/Kolkata') - interval '5 months',
                              date_trunc('month', now() at time zone 'Asia/Kolkata'), interval '1 month') m
         left join (select date_trunc('month', b.start_at at time zone 'Asia/Kolkata') as month, total_amount - refund_amount as amount
                      ${from} and b.status in ('completed', 'cancelled')) e on e.month = m
        group by m order by m`, [ownerId]);
    const spaces = await q.query<Earnings["spaces"][number]>(
      `select s.id, s.title, coalesce(sum(b.total_amount - b.refund_amount) filter (where b.status in ('completed', 'cancelled')), 0) as amount,
              coalesce(sum(extract(epoch from b.end_at - b.start_at) / 3600) filter (where b.status = 'completed'), 0) as hours,
              count(b.id) filter (where b.status = 'completed') as bookings
         from parking_spaces s left join bookings b on b.space_id = s.id
        where s.owner_id = $1 group by s.id order by amount desc, s.title`, [ownerId]);
    return { ...t, months, spaces };
  });
