import "server-only";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import type { Place } from "@/lib/places";

// Nominatim allows one request per second and asks apps to cache answers.
const cacheStore = new Map<string, Place[]>();
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

export async function geocode(query: string): Promise<Place[]> {
  const key = query.trim().toLowerCase();
  const hit = cacheStore.get(key);
  if (hit) return hit;
  if (!env.geocoderUrl) throw new AppError(503, "GEOCODER_OFF", "Address search is turned off. Pick a place on the map instead.");
  if (waiting >= 5) throw new AppError(429, "RATE_LIMITED", "Address search is busy. Try again in a few seconds.");
  waiting++;
  const job = queue.then(() => lookUp(query)).finally(() => { waiting--; });
  queue = job.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 1000)));
  const places = await job;
  if (cacheStore.size > 500) cacheStore.delete(cacheStore.keys().next().value!);
  cacheStore.set(key, places);
  return places;
}

async function lookUp(query: string): Promise<Place[]> {
  const url = `${env.geocoderUrl}/search?${new URLSearchParams({ q: query, format: "jsonv2", countrycodes: "in", limit: "5" })}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": env.geocoderUserAgent }, signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = (await res.json()) as { display_name: string; lat: string; lon: string }[];
    return rows.map((r) => {
      const [name, ...rest] = r.display_name.split(", ");
      return { name, detail: rest.slice(0, 3).join(", "), lat: Number(r.lat), lng: Number(r.lon) };
    });
  } catch (error) {
    console.warn("Geocoder failed:", (error as Error).message);
    throw new AppError(502, "GEOCODER_FAILED", "Address search is not reachable. Pick a listed place or tap the map instead.");
  }
}
