"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { ParkingMap } from "@/components/map";
import { DemoBadge, Rating } from "@/components/ui/display";
import { DayRuler } from "@/components/day-ruler";
import { rupees } from "@/lib/format";
import { clockOf, minutesOf, clock12 } from "@/lib/time";
import type { SpaceResult } from "@/lib/types";

const CENTER = { lat: 12.9515, lng: 77.6235 };

/** Real listings from the database on a real map. Choosing a pin changes the card. */
export function HeroMap({ spaces }: { spaces: SpaceResult[] }) {
  const [id, setId] = useState<string | null>(spaces[0]?.id ?? null);
  const points = useMemo(() => spaces.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, label: rupees(s.price_hourly), title: s.title })), [spaces]);
  const s = spaces.find((x) => x.id === id) ?? spaces[0];
  const from = s?.window_start && clockOf(s.window_start), raw = s?.window_end && clockOf(s.window_end);
  const to = raw === "00:00" ? "24:00" : raw;
  return (
    <div className="relative h-[430px] overflow-hidden rounded-2xl border border-line shadow-float sm:h-[520px]">
      <ParkingMap className="size-full" bundledOnly attributionAt="top-left" points={points} selectedId={id} onSelect={(v) => v && setId(v)} center={CENTER} zoom={12.1} label="Preview map with parking spaces in Bengaluru" />
      <AnimatePresence mode="wait">
        {s && (
          <motion.div key={s.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}
            className="absolute right-3 bottom-3 left-3 rounded-xl border border-line bg-surface p-4 shadow-float sm:right-auto sm:bottom-5 sm:left-5 sm:w-80">
            <div className="flex items-start justify-between gap-3"><p className="leading-snug font-semibold">{s.title}</p><p className="nums shrink-0 font-semibold">{rupees(s.price_hourly)}<span className="text-sm font-normal text-soft">/hr</span></p></div>
            <div className="mt-1 flex items-center gap-2.5 text-sm text-soft"><span>{s.area}</span><Rating avg={s.rating_avg} count={s.rating_count} />{s.is_demo && <DemoBadge />}</div>
            {from && to && <div className="mt-3"><DayRuler compact labels={false} open={{ start: minutesOf(from), end: minutesOf(to) }} /><p className="mt-1.5 text-sm text-forest">Open tomorrow, {clock12(from)} to {clock12(to).toLowerCase() === "midnight" ? "midnight" : clock12(to)}</p></div>}
            <Link href={`/spaces/${s.id}`} className="mt-2.5 inline-flex items-center gap-1 rounded text-sm font-medium text-forest hover:underline">View this space<ArrowRight className="size-3.5" aria-hidden /></Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
