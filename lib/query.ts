import type { Query } from "@/components/search/use-search";
import { PLACES } from "./places";
import { date, time } from "./validation";
import { VEHICLES, type Vehicle } from "./constants";
import { defaultSlot, minutesOf, toInstant } from "./time";
import type { Profile } from "./types";

export type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Date, times and vehicle from the address bar; anything invalid falls back to a default. */
export function readSlot(p: Params, profile?: Profile | null) {
  const base = defaultSlot();
  const d = one(p.date), s = one(p.start), e = one(p.end), v = one(p.vehicle);
  const valid = date.safeParse(d).success && time.safeParse(s).success && time.safeParse(e).success
    && minutesOf(e!) > minutesOf(s!) && new Date(toInstant(d!, s!)).getTime() > Date.now();
  return {
    ...(valid ? { date: d!, start: s!, end: e! } : base),
    vehicle: (v && v in VEHICLES ? v : profile?.pref_vehicle ?? "car") as Vehicle,
  };
}
export function readQuery(p: Params, profile?: Profile | null): Query {
  const lat = Number(one(p.lat)), lng = Number(one(p.lng));
  const ok = one(p.lat) && one(p.lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const home = PLACES[1];
  return {
    ...readSlot(p, profile),
    place: ok ? (one(p.place) || "Chosen location").slice(0, 120) : home.name,
    lat: ok ? lat : home.lat, lng: ok ? lng : home.lng,
    maxDistance: 5, maxPrice: profile?.pref_max_price ?? undefined, covered: false, security: [], amenities: [],
    preference: profile?.pref_profile ?? "best",
  };
}
