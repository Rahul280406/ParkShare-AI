"use client";
import Link from "next/link";
import { ShieldCheck, Umbrella, Zap } from "lucide-react";
import { SECURITY } from "@/lib/constants";
import { km, rupees, cn } from "@/lib/format";
import { clock12, clockOf, minutesInDay, minutesOf } from "@/lib/time";
import type { Result } from "./search/use-search";
import { detailsHref, type Query } from "./search/use-search";
import { DayRuler } from "./day-ruler";
import { SaveButton } from "./save-button";
import { ScoreBadge } from "./score";
import { SpaceImage } from "./space-art";
import { Badge, DemoBadge, Rating } from "./ui/display";

/** Search result card. Hovering or focusing it highlights its pin on the map. */
export function SpaceCard({ space: s, query, selected, onSelect, canSave, saved }: {
  space: Result; query: Query; selected: boolean; onSelect: (id: string) => void; canSave: boolean; saved: boolean;
}) {
  const span = (a: string | null, b: string | null) => (a && b ? { start: minutesInDay(a, query.date), end: minutesInDay(b, query.date) } : null);
  const open = span(s.window_start, s.window_end);
  // Bookings on each side of the free gap; the exact list is on the details page.
  const busy = open && s.free_from && s.free_until && !s.has_conflict
    ? [{ start: open.start, end: minutesInDay(s.free_from, query.date) }, { start: minutesInDay(s.free_until, query.date), end: open.end }].filter((b) => b.end > b.start) : [];
  return (
    <article id={`space-${s.id}`} onMouseEnter={() => onSelect(s.id)} onFocus={() => onSelect(s.id)}
      className={cn("group relative grid grid-cols-[112px_1fr] overflow-hidden rounded-card border bg-surface transition-[border-color,box-shadow] sm:grid-cols-[168px_1fr]",
        selected ? "border-forest shadow-float" : "border-line shadow-card")}>
      <SpaceImage photo={s.photo} type={s.parking_type} covered={s.is_covered} title={s.title} className="h-full min-h-44" />
      <div className="flex min-w-0 flex-col p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="leading-snug font-semibold"><Link href={detailsHref(s.id, query)} className="rounded after:absolute after:inset-0">{s.title}</Link></h3>
            <p className="mt-0.5 text-sm text-soft">{s.area}, <span title="Straight-line distance. Driving distance is longer.">{km(s.distance_km)} straight line</span></p>
          </div>
          {s.match && <ScoreBadge score={s.match.score} />}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Rating avg={s.rating_avg} count={s.rating_count} />
          {s.is_demo && <DemoBadge />}
          {s.owner_verified && <Badge tone="green"><ShieldCheck className="size-3.5" aria-hidden />Verified owner</Badge>}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-soft">
          <span className="inline-flex items-center gap-1"><Umbrella className="size-3.5" aria-hidden />{s.is_covered ? "Covered" : "Open air"}</span>
          {s.amenities.includes("ev_charging") && <span className="inline-flex items-center gap-1"><Zap className="size-3.5" aria-hidden />EV charging</span>}
          <span>{s.security_features.length ? s.security_features.slice(0, 3).map((f) => SECURITY[f]).join(", ") : "No security listed"}</span>
        </p>
        <div className="mt-3">
          <DayRuler open={open} busy={busy} wanted={{ start: minutesOf(query.start), end: minutesOf(query.end) }} compact labels={false} />
          <p className={cn("mt-1.5 text-sm", s.is_available ? "text-forest" : "text-danger")}>
            {s.is_available && s.free_from && s.free_until ? `Free ${clock12(clockOf(s.free_from))} to ${minutesInDay(s.free_until, query.date) === 1440 ? "midnight" : clock12(clockOf(s.free_until))}` : s.excluded ?? "Not available at this time"}
            {s.is_available && s.excluded && <span className="text-danger">. {s.excluded}</span>}
          </p>
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <p className="nums"><span className="text-lg font-semibold">{rupees(s.price_hourly)}</span><span className="text-sm text-soft"> / hour</span>
            {s.match && <span className="block text-sm text-soft">{rupees(s.match.total_price)} for your time</span>}</p>
          <div className="relative flex items-center gap-2">
            <SaveButton id={s.id} saved={saved} canSave={canSave} />
            <span className="hidden h-10 items-center rounded-[10px] bg-forest px-3.5 text-sm font-medium text-white group-hover:bg-forest-dark sm:inline-flex" aria-hidden>View details</span>
          </div>
        </div>
      </div>
    </article>
  );
}
