import config from "@/recommender/config.json";
import { haversineKm } from "@/lib/geo";
import type { Preference } from "@/lib/constants";
import type { RecommendationResult, Scored, SpaceResult, Weights } from "@/lib/types";

/*
 * ParkShare weighted recommendation algorithm, TypeScript edition.
 *
 * The main implementation is the Python service in recommender/app/engine.py.
 * This copy keeps recommendations working when that service is not running.
 * Both read recommender/config.json, and tests/parity.test.ts checks that they
 * give the same scores for the same input.
 *
 * It is a fixed formula, NOT machine learning: nothing here is trained and
 * nothing is predicted.
 */
export interface EngineRequest {
  destination: { lat: number; lng: number };
  start: string; end: string;
  max_distance_km?: number | null; max_price_hourly?: number | null;
  weights?: Weights | null; preference?: Preference; limit?: number;
  candidates: Candidate[];
}
export type Candidate = { id: string } & Partial<Pick<SpaceResult,
  "lat" | "lng" | "price_hourly" | "price_daily" | "free_from" | "free_until" | "has_conflict" | "is_covered"
  | "security_features" | "owner_verified" | "rating_avg" | "rating_count">>;

const clamp = (v: number) => Math.min(100, Math.max(0, v));
const round = (v: number, d = 1) => Math.round((v + Number.EPSILON) * 10 ** d) / 10 ** d;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const minutesBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 60000;
const PARTS = ["distance", "price", "availability", "quality"] as const;

/** Weights may arrive on any scale (sliders send 0 to 100). They always add up to 1 here. */
export function normaliseWeights(w: Weights): Weights {
  const total = PARTS.reduce((s, k) => s + w[k], 0);
  if (!(total > 0) || PARTS.some((k) => !(w[k] >= 0))) throw new Error("Weights must be zero or more, and not all zero.");
  return Object.fromEntries(PARTS.map((k) => [k, w[k] / total])) as unknown as Weights;
}

function qualityScore(c: Candidate) {
  const q = config.quality;
  const cautions: string[] = [];
  const points = q.security_points as Record<string, number>;
  const security = clamp((c.security_features ?? []).reduce((s, f) => s + (points[f] ?? 0), 0));
  // A few reviews are weak evidence, so the average is pulled towards a neutral
  // 3.5 until enough reviews exist. With no reviews it is exactly 3.5.
  const count = finite(c.rating_avg) ? Math.max(0, c.rating_count ?? 0) : 0;
  const mean = (q.rating_prior_mean * q.rating_prior_weight + (c.rating_avg ?? 0) * count) / (q.rating_prior_weight + count);
  if (count === 0) cautions.push("No reviews yet, so a neutral rating was used");
  if (c.is_covered == null) cautions.push("Covered or open parking is not stated");
  const covered = c.is_covered == null ? 50 : c.is_covered ? 100 : 0;
  const verified = c.owner_verified ? 100 : 0;
  const score = q.parts.security * security + q.parts.rating * clamp(((mean - 1) / 4) * 100)
    + q.parts.covered * covered + q.parts.verified * verified;
  return { score: clamp(score), cautions };
}

const LABEL: Record<string, string> = {
  cctv: "CCTV", guard: "security guard", gated: "gated entry", lighting: "good lighting", access_control: "access control",
};
const joinWords = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);

export function recommend(req: EngineRequest): Omit<RecommendationResult, "engine"> {
  const startedAt = performance.now();
  const weights = normaliseWeights(req.weights ?? config.profiles[req.preference ?? "best"]);
  const maxKm = req.max_distance_km ?? config.defaults.max_distance_km;
  const ceiling = req.max_price_hourly ?? config.defaults.price_ceiling_hourly;
  const minutes = minutesBetween(req.start, req.end);
  if (!(minutes > 0)) throw new Error("The end time must be after the start time.");
  const hours = minutes / 60;

  const excluded: RecommendationResult["excluded"] = [];
  const scored: (Scored & { raw: number })[] = [];

  for (const c of req.candidates) {
    const drop = (code: string, reason: string) => excluded.push({ id: c.id, code, reason });

    // Step 1: eligibility. Incomplete data is left out instead of guessed.
    if (!finite(c.lat) || !finite(c.lng) || Math.abs(c.lat) > 90 || Math.abs(c.lng) > 180) { drop("missing_location", "The location is missing"); continue; }
    if (!finite(c.price_hourly) || !finite(c.price_daily) || c.price_hourly <= 0 || c.price_daily <= 0) { drop("missing_price", "The price is missing"); continue; }
    if (c.has_conflict) { drop("booked", "Already booked for part of this time"); continue; }
    if (!c.free_from || !c.free_until) { drop("closed", "Not open on this day"); continue; }
    const before = minutesBetween(c.free_from, req.start);
    const after = minutesBetween(req.end, c.free_until);
    if (!(before >= 0 && after >= 0)) { drop("time_not_covered", "Not open for the complete time"); continue; }
    const distance = haversineKm(req.destination, { lat: c.lat, lng: c.lng });
    if (distance > maxKm) { drop("too_far", "Farther than your maximum distance"); continue; }
    const total = Math.min(c.price_hourly * hours, c.price_daily);
    const hourly = total / hours;
    if (req.max_price_hourly != null && hourly > req.max_price_hourly) { drop("over_budget", "Above your maximum price"); continue; }

    // Step 2: every criterion becomes a score from 0 to 100.
    const buffer = config.availability.buffer_minutes;
    const quality = qualityScore(c);
    const components: Weights = {
      distance: clamp(100 * (1 - distance / maxKm)),
      price: clamp(100 * (1 - hourly / ceiling)),
      // Eligible spaces start at 60. Spare time before and after earns the rest,
      // because it protects against arriving early or leaving late.
      availability: clamp(config.availability.base +
        (100 - config.availability.base) * ((Math.min(before, buffer) + Math.min(after, buffer)) / (2 * buffer))),
      quality: quality.score,
    };

    // Step 3: weighted sum. Contributions show how each criterion built the score.
    const contributions = Object.fromEntries(PARTS.map((k) => [k, weights[k] * components[k]])) as unknown as Weights;
    const raw = PARTS.reduce((s, k) => s + contributions[k], 0);

    // Step 4: explain it in words.
    const reasons = [
      `${distance < 1 ? `${Math.round(distance * 100) * 10} m` : `${distance.toFixed(1)} km`} from your destination in a straight line`,
      req.max_price_hourly != null && components.price >= 1
        ? `₹${round(hourly, 0)} an hour, ${Math.round(components.price)}% under your limit`
        : `₹${round(hourly, 0)} an hour for this booking`,
    ];
    if (c.price_daily < c.price_hourly * hours) reasons.push("The daily price cap lowers the total");
    if (before >= buffer && after >= buffer) reasons.push("Free for at least an hour before and after your booking");
    else if (before > 0 || after > 0) reasons.push("Open for your complete time, with a little to spare");
    else reasons.push("Open for exactly the time you need");
    const strengths = (c.security_features ?? []).filter((f) => LABEL[f]).map((f) => LABEL[f]);
    if (strengths.length) reasons.push(`Has ${joinWords(strengths)}`);
    if (c.owner_verified) reasons.push("Verified owner");

    scored.push({
      id: c.id, raw, score: round(raw),
      components: Object.fromEntries(PARTS.map((k) => [k, round(components[k])])) as unknown as Weights,
      contributions: Object.fromEntries(PARTS.map((k) => [k, round(contributions[k])])) as unknown as Weights,
      distance_km: round(distance, 3), total_price: round(total, 2), effective_hourly: round(hourly, 2),
      reasons, cautions: quality.cautions,
    });
  }

  // Step 5: rank. Ties are settled by distance, then price, then id, so the
  // same request always returns the same order.
  scored.sort((a, b) => b.raw - a.raw || a.distance_km - b.distance_km || a.total_price - b.total_price || (a.id < b.id ? -1 : 1));
  return {
    version: config.version, weights, compute_ms: round(performance.now() - startedAt, 3), excluded,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    ranked: scored.slice(0, req.limit ?? config.defaults.limit).map(({ raw, ...s }) => s),
  };
}
