import "server-only";
import { asUser } from "@/lib/db";
import type { Notification, Profile } from "@/lib/types";
import type { z } from "zod";
import type { profileSchema, reportSchema } from "@/lib/validation";

export async function updateProfile(userId: string, p: z.output<typeof profileSchema>) {
  await asUser(userId, (q) => q.query(
    `update profiles set full_name = $2, phone = $3, owner_type = coalesce($4, owner_type),
            pref_profile = coalesce($5, pref_profile), pref_vehicle = coalesce($6, pref_vehicle),
            pref_max_price = case when $8::boolean then $7::numeric else pref_max_price end
      where id = $1`,
    [userId, p.full_name, p.phone, p.owner_type ?? null, p.pref_profile ?? null, p.pref_vehicle ?? null,
      p.pref_max_price ?? null, p.pref_max_price !== undefined]));
}
export const requestVerification = (userId: string, note: string) =>
  asUser(userId, (q) => q.query("select request_verification($1)", [note]));

export const listNotifications = (userId: string) =>
  asUser(userId, (q) => q.query<Notification>(
    "select id, title, body, link, read_at, created_at from notifications where user_id = $1 order by created_at desc limit 30", [userId]));
export const markNotificationsRead = (userId: string) =>
  asUser(userId, (q) => q.query("update notifications set read_at = now() where user_id = $1 and read_at is null", [userId]));

export const createReport = (user: Profile | null, r: z.output<typeof reportSchema>) =>
  asUser(user?.id ?? null, (q) => q.query(
    `insert into reports (reporter_id, contact_name, contact_email, category, space_id, booking_id, subject, details)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [user?.id ?? null, r.contact_name ?? user?.full_name ?? null, r.contact_email ?? user?.email ?? null, r.category,
      r.space_id ?? null, r.booking_id ?? null, r.subject, r.details]));
export interface MyReport { id: string; subject: string; status: string; admin_note: string | null; created_at: string }
export const listMyReports = (userId: string) =>
  asUser(userId, (q) => q.query<MyReport>(
    "select id, subject, status, admin_note, created_at from reports where reporter_id = $1 order by created_at desc limit 20", [userId]));
