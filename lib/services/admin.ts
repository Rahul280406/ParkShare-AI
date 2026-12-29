import "server-only";
import { asUser } from "@/lib/db";
import type { Profile, Space } from "@/lib/types";

// Each query runs as the administrator, and the database checks that role again.
export type AdminUser = Profile & { spaces: number; bookings: number; reports: number };
export const adminUsers = (id: string) => asUser(id, (q) => q.query<AdminUser>(
  `select p.*, (select count(*) from parking_spaces s where s.owner_id = p.id and s.status <> 'archived') as spaces,
          (select count(*) from bookings b where b.driver_id = p.id) as bookings,
          (select count(*) from reports r left join parking_spaces s on s.id = r.space_id
            where r.status in ('open', 'in_review') and s.owner_id = p.id) as reports
     from profiles p order by p.created_at desc, p.full_name limit 1000`));

export type AdminSpace = Space & { owner_name: string; owner_verified: boolean; bookings: number; reports: number };
export const adminSpaces = (id: string) => asUser(id, (q) => q.query<AdminSpace>(
  `select s.*, p.full_name as owner_name, p.verification_status = 'verified' as owner_verified,
          (select count(*) from bookings b where b.space_id = s.id) as bookings,
          (select count(*) from reports r where r.space_id = s.id and r.status in ('open', 'in_review')) as reports
     from parking_spaces s join profiles p on p.id = s.owner_id
    order by reports desc, s.created_at desc, s.title limit 1000`));

export interface AdminReport {
  id: string; category: string; subject: string; details: string; status: "open" | "in_review" | "resolved" | "dismissed";
  admin_note: string | null; created_at: string; contact_name: string | null; contact_email: string | null;
  space_id: string | null; space_title: string | null; booking_reference: string | null;
}
export const adminReports = (id: string) => asUser(id, (q) => q.query<AdminReport>(
  `select r.*, s.title as space_title, b.reference as booking_reference
     from reports r left join parking_spaces s on s.id = r.space_id left join bookings b on b.id = r.booking_id
    order by array_position(array['open', 'in_review', 'resolved', 'dismissed'], r.status), r.created_at desc limit 500`));

export interface PlatformStats {
  drivers: number; owners: number; suspended: number; pending_verification: number;
  active_spaces: number; total_spaces: number; open_reports: number;
  value: number; statuses: { status: string; count: number }[];
  weeks: { week: string; count: number }[]; areas: { area: string; count: number }[];
  hours: { hour: number; count: number }[];
}
export const platformStats = (id: string): Promise<PlatformStats> => asUser(id, async (q) => {
  await q.query("select refresh_booking_statuses()");
  const [t] = await q.query<PlatformStats>(
    `select (select count(*) from profiles where role = 'driver') as drivers,
            (select count(*) from profiles where role = 'owner') as owners,
            (select count(*) from profiles where status = 'suspended') as suspended,
            (select count(*) from profiles where verification_status = 'pending') as pending_verification,
            (select count(*) from parking_spaces where status = 'active') as active_spaces,
            (select count(*) from parking_spaces where status <> 'archived') as total_spaces,
            (select count(*) from reports where status in ('open', 'in_review')) as open_reports,
            (select coalesce(sum(total_amount - refund_amount), 0) from bookings where status in ('completed', 'cancelled')) as value`);
  t.statuses = await q.query("select status, count(*) as count from bookings group by status");
  t.weeks = await q.query(
    `select to_char(w, 'YYYY-MM-DD') as week, count(b.id) as count
       from generate_series(date_trunc('week', now() at time zone 'Asia/Kolkata') - interval '7 weeks',
                            date_trunc('week', now() at time zone 'Asia/Kolkata'), interval '1 week') w
       left join bookings b on date_trunc('week', b.start_at at time zone 'Asia/Kolkata') = w
            and b.status in ('confirmed', 'completed') group by w order by w`);
  t.areas = await q.query(
    `select s.area, count(*) as count from bookings b join parking_spaces s on s.id = b.space_id
      where b.status in ('confirmed', 'completed') group by s.area order by count desc, s.area limit 8`);
  t.hours = await q.query(
    `select h as hour, count(b.id) as count from generate_series(0, 23) h
       left join bookings b on b.status in ('confirmed', 'completed')
            and h >= extract(hour from b.start_at at time zone 'Asia/Kolkata')
            and h < extract(epoch from (b.end_at at time zone 'Asia/Kolkata') - date_trunc('day', b.start_at at time zone 'Asia/Kolkata')) / 3600
      group by h order by h`);
  return t;
});

export const setUserStatus = (id: string, user: string, status: string, reason: string | null) =>
  asUser(id, (q) => q.query("select admin_set_user_status($1, $2, $3)", [user, status, reason]));
export const setVerification = (id: string, user: string, verified: boolean, reason: string | null) =>
  asUser(id, (q) => q.query("select admin_set_verification($1, $2, $3)", [user, verified, reason]));
export const setSpaceStatusAsAdmin = (id: string, space: string, status: string, reason: string | null) =>
  asUser(id, (q) => q.query("select admin_set_space_status($1, $2, $3)", [space, status, reason]));
export const updateReport = (id: string, report: string, status: string, note: string | null) =>
  asUser(id, (q) => q.query("select admin_update_report($1, $2, $3)", [report, status, note]));
