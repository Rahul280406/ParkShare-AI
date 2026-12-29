import "server-only";
import { asUser, type Queryable } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { toInstant } from "@/lib/time";
import { getRecommendations } from "@/lib/recommend/client";
import type { Availability, Photo, RecommendationResult, Review, Space, SpaceResult } from "@/lib/types";
import type { SearchInput, SpaceInput } from "@/lib/validation";

const clean = (t: string) => t.slice(0, 5); // "09:00:00" -> "09:00"

// ---------------------------------------------------------------- discovery
export interface SearchResponse {
  start: string; end: string;
  spaces: SpaceResult[];                 // every match, bookable or not
  recommendation: RecommendationResult;  // ranked and explained, bookable only
}

/** Finds spaces near a destination, applies the filters and ranks them. */
export async function searchSpaces(userId: string | null, s: SearchInput, limit = 100): Promise<SearchResponse> {
  const start = toInstant(s.date, s.start), end = toInstant(s.date, s.end);
  const rows = await asUser(userId, (q) => q.query<SpaceResult>(
    "select * from search_spaces($1, $2, $3, $4, $5, $6)", [s.lat, s.lng, s.maxDistance, start, end, s.vehicle]));
  const spaces = rows.filter((r) =>
    (!s.covered || r.is_covered) &&
    s.security.every((f) => r.security_features.includes(f)) &&
    s.amenities.every((f) => r.amenities.includes(f)));
  const recommendation = await getRecommendations({
    destination: { lat: s.lat, lng: s.lng }, start, end,
    max_distance_km: s.maxDistance, max_price_hourly: s.maxPrice ?? null,
    preference: s.preference, weights: s.weights ?? null, limit,
    // Only what the algorithm needs leaves the app: no titles, no owners.
    candidates: spaces.map((c) => ({
      id: c.id, lat: c.lat, lng: c.lng, price_hourly: c.price_hourly, price_daily: c.price_daily,
      free_from: c.free_from, free_until: c.free_until, has_conflict: c.has_conflict, is_covered: c.is_covered,
      security_features: c.security_features, owner_verified: c.owner_verified,
      rating_avg: c.rating_avg, rating_count: c.rating_count,
    })),
  });
  return { start, end, spaces, recommendation };
}

/** Spaces for the landing page: well-rated ones from different parts of the city. */
export async function featuredSpaces(limit = 6): Promise<SpaceResult[]> {
  const rows = await asUser(null, (q) => q.query<SpaceResult>("select * from search_spaces(12.9716, 77.5946, 30)"));
  const seen = new Set<string>();
  return rows
    .sort((a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || b.rating_count - a.rating_count)
    .filter((r) => !seen.has(r.area) && seen.add(r.area)).slice(0, limit);
}

// ------------------------------------------------------------------ details
export interface SpaceDetails {
  space: Space; availability: Availability[]; photos: Photo[]; reviews: Review[];
  rating_avg: number | null; rating_count: number;
  owner: { display_name: string; owner_type: string; is_verified: boolean; member_since: string };
  saved: boolean;
}

export async function getSpace(userId: string | null, id: string): Promise<SpaceDetails | null> {
  return asUser(userId, async (q) => {
    const [space] = await q.query<Space>("select * from parking_spaces where id = $1", [id]);
    if (!space) return null;
    const [owner] = await q.query<SpaceDetails["owner"]>("select * from public_profiles where id = $1", [space.owner_id]);
    const reviews = await q.query<Review>(
      `select r.id, r.rating, r.comment, r.created_at, p.display_name as author, p.is_demo
         from reviews r join public_profiles p on p.id = r.driver_id where r.space_id = $1 order by r.created_at desc`, [id]);
    const [saved] = userId ? await q.query("select 1 from saved_parking where space_id = $1 and driver_id = $2", [id, userId]) : [];
    return {
      space, owner, reviews, saved: Boolean(saved),
      availability: await getAvailability(q, id), photos: await getPhotos(q, id),
      rating_count: reviews.length,
      rating_avg: reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null,
    };
  });
}

const getAvailability = async (q: Queryable, id: string) =>
  (await q.query<Availability>("select weekday, start_time, end_time from parking_availability where space_id = $1 order by weekday", [id]))
    .map((a) => ({ ...a, start_time: clean(a.start_time), end_time: clean(a.end_time) }));
const getPhotos = (q: Queryable, id: string) =>
  q.query<Photo>("select id, path from parking_photos where space_id = $1 order by position, created_at", [id]);

export const busySlots = (userId: string | null, id: string, date: string) =>
  asUser(userId, (q) => q.query<{ start_at: string; end_at: string }>(
    "select * from space_busy_slots($1, $2, $3)", [id, toInstant(date, "00:00"), toInstant(date, "24:00")]));

export const exactLocation = (userId: string, id: string) =>
  asUser(userId, async (q) => (await q.query<{ address: string; lat: number; lng: number; access_instructions: string | null }>(
    "select address, lat, lng, access_instructions from parking_space_private where space_id = $1", [id]))[0] ?? null);

// --------------------------------------------------------- owner's listings
export interface OwnerSpace extends Space {
  photo: string | null; rating_avg: number | null; rating_count: number; upcoming: number; availability: Availability[];
}
export async function listOwnerSpaces(ownerId: string): Promise<OwnerSpace[]> {
  const rows = await asUser(ownerId, (q) => q.query<OwnerSpace>(
    `select s.*, (select path from parking_photos p where p.space_id = s.id order by position, created_at limit 1) as photo,
            (select round(avg(rating), 2) from reviews r where r.space_id = s.id) as rating_avg,
            (select count(*) from reviews r where r.space_id = s.id) as rating_count,
            (select count(*) from bookings b where b.space_id = s.id and b.status in ('pending', 'confirmed') and b.end_at > now()) as upcoming,
            coalesce((select json_agg(json_build_object('weekday', weekday, 'start_time', to_char(start_time, 'HH24:MI'),
                      'end_time', case when end_time = '24:00' then '24:00' else to_char(end_time, 'HH24:MI') end) order by weekday)
                      from parking_availability a where a.space_id = s.id), '[]') as availability
       from parking_spaces s where s.owner_id = $1 and s.status <> 'archived' order by s.created_at desc`, [ownerId]));
  return rows;
}

const COLUMNS = ["title", "description", "area", "city", "parking_type", "vehicle_types", "is_covered", "security_features",
  "amenities", "price_hourly", "price_daily", "manual_approval", "restrictions"] as const;

export async function createSpace(ownerId: string, input: SpaceInput): Promise<string> {
  return asUser(ownerId, async (q) => {
    const [{ id }] = await q.query<{ id: string }>(
      `insert into parking_spaces (owner_id, ${COLUMNS.join(", ")})
       values ($1, ${COLUMNS.map((_, i) => `$${i + 2}`).join(", ")}) returning id`,
      [ownerId, ...COLUMNS.map((c) => input[c])]);
    await q.query("insert into parking_space_private (space_id, address, lat, lng, access_instructions) values ($1, $2, $3, $4, $5)",
      [id, input.address, input.lat, input.lng, input.access_instructions]);
    await writeAvailability(q, id, input.availability);
    return id;
  });
}

export async function updateSpace(ownerId: string, id: string, input: SpaceInput) {
  await asUser(ownerId, async (q) => {
    const rows = await q.query(
      `update parking_spaces set ${COLUMNS.map((c, i) => `${c} = $${i + 3}`).join(", ")} where id = $1 and owner_id = $2 returning id`,
      [id, ownerId, ...COLUMNS.map((c) => input[c])]);
    if (!rows.length) throw new AppError(404, "NOT_FOUND", "Parking space not found.");
    await q.query("update parking_space_private set address = $2, lat = $3, lng = $4, access_instructions = $5 where space_id = $1",
      [id, input.address, input.lat, input.lng, input.access_instructions]);
    await writeAvailability(q, id, input.availability);
  });
}

async function writeAvailability(q: Queryable, id: string, list: Availability[]) {
  await q.query("delete from parking_availability where space_id = $1", [id]);
  for (const a of list) {
    await q.query("insert into parking_availability (space_id, weekday, start_time, end_time) values ($1, $2, $3, $4)",
      [id, a.weekday, a.start_time, a.end_time]);
  }
}

export async function setAvailability(ownerId: string, id: string, list: Availability[]) {
  await asUser(ownerId, async (q) => {
    await assertOwner(q, ownerId, id);
    await writeAvailability(q, id, list);
  });
}

export async function assertOwner(q: Queryable, ownerId: string, id: string) {
  const [s] = await q.query("select 1 from parking_spaces where id = $1 and owner_id = $2 and status <> 'archived'", [id, ownerId]);
  if (!s) throw new AppError(404, "NOT_FOUND", "Parking space not found.");
}

export async function setSpaceStatus(ownerId: string, id: string, status: "active" | "inactive") {
  const rows = await asUser(ownerId, (q) => q.query(
    "update parking_spaces set status = $3 where id = $1 and owner_id = $2 returning id", [id, ownerId, status]));
  if (!rows.length) throw new AppError(404, "NOT_FOUND", "Parking space not found.");
}

export const deleteSpace = (ownerId: string, id: string) =>
  asUser(ownerId, async (q) => (await q.query<{ result: string }>("select delete_space($1) as result", [id]))[0].result);

// ------------------------------------------------------------------- saved
export async function setSaved(userId: string, spaceId: string, saved: boolean) {
  await asUser(userId, (q) => saved
    ? q.query("insert into saved_parking (driver_id, space_id) values ($1, $2) on conflict do nothing", [userId, spaceId])
    : q.query("delete from saved_parking where driver_id = $1 and space_id = $2", [userId, spaceId]));
}
export const savedIds = (userId: string) =>
  asUser(userId, async (q) => (await q.query<{ space_id: string }>("select space_id from saved_parking where driver_id = $1", [userId])).map((r) => r.space_id));
export const listSaved = (userId: string) =>
  asUser(userId, (q) => q.query<Space & { photo: string | null; rating_avg: number | null; rating_count: number }>(
    `select s.*, (select path from parking_photos p where p.space_id = s.id order by position, created_at limit 1) as photo,
            (select round(avg(rating), 2) from reviews r where r.space_id = s.id) as rating_avg,
            (select count(*) from reviews r where r.space_id = s.id) as rating_count
       from saved_parking v join parking_spaces s on s.id = v.space_id where v.driver_id = $1 order by v.created_at desc`, [userId]));
