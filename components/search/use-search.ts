"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { Amenity, Preference, Security, Vehicle } from "@/lib/constants";
import { minutesOf, toInstant } from "@/lib/time";
import type { RecommendationResult, Scored, SpaceResult, Weights } from "@/lib/types";

export interface Query {
  place: string; lat: number; lng: number; date: string; start: string; end: string; vehicle: Vehicle;
  maxDistance: number; maxPrice?: number; covered: boolean; security: Security[]; amenities: Amenity[];
  preference: Preference; weights?: Weights;
}
export interface Result extends SpaceResult { match: Scored | null; excluded: string | null }
interface Response { start: string; end: string; spaces: SpaceResult[]; recommendation: RecommendationResult }

/** Runs the search again shortly after any input changes. */
export function useParkingSearch(initial: Query) {
  const [query, setQuery] = useState(initial);
  const [data, setData] = useState<Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const first = useRef(true);
  const problem = minutesOf(query.end) <= minutesOf(query.start) ? "The end time must be after the start time." : "";

  useEffect(() => {
    if (problem) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true); setError("");
      try {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { place, ...body } = query;
        setData(await api<Response>("/api/search", { body, signal: controller.signal }));
        setLoading(false);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError(messageOf(e)); setLoading(false);
      }
    }, first.current ? 0 : 250);
    first.current = false;
    const p = new URLSearchParams({ place: query.place, lat: String(query.lat), lng: String(query.lng), ...slotParams(query) });
    window.history.replaceState(null, "", `?${p}`);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, problem, attempt]);

  const results = useMemo<Result[]>(() => {
    if (!data) return [];
    const ranked = new Map(data.recommendation.ranked.map((r) => [r.id, r]));
    const out = new Map(data.recommendation.excluded.map((r) => [r.id, r.reason]));
    return data.spaces.map((s) => ({ ...s, match: ranked.get(s.id) ?? null, excluded: out.get(s.id) ?? null }));
  }, [data]);

  return {
    query, results, recommendation: data?.recommendation ?? null, loading: loading && !problem, error: problem || error,
    update: (patch: Partial<Query>) => setQuery((q) => ({ ...q, ...patch })), retry: () => setAttempt((n) => n + 1),
  };
}
export const slotParams = (q: Pick<Query, "date" | "start" | "end" | "vehicle">) => ({ date: q.date, start: q.start, end: q.end, vehicle: q.vehicle });
export const detailsHref = (id: string, q: Pick<Query, "date" | "start" | "end" | "vehicle">) => `/spaces/${id}?${new URLSearchParams(slotParams(q))}`;
export const isPast = (q: Query) => new Date(toInstant(q.date, q.start)).getTime() <= Date.now();
