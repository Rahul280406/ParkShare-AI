import Link from "next/link";
import { rupees } from "@/lib/format";
import type { ParkingType } from "@/lib/constants";
import { SpaceImage } from "./space-art";
import { DemoBadge, Rating } from "./ui/display";

/** Upright card for featured and saved spaces. */
export function FeaturedCard({ s, children }: { s: { id: string; title: string; area: string; photo: string | null; parking_type: ParkingType; is_covered: boolean; price_hourly: number; price_daily: number; rating_avg: number | null; rating_count: number; is_demo: boolean }; children?: React.ReactNode }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card transition-shadow hover:shadow-float">
      <SpaceImage photo={s.photo} type={s.parking_type} covered={s.is_covered} title={s.title} className="aspect-[5/3]" />
      <div className="flex flex-1 flex-col p-4">
        <h3 className="leading-snug font-semibold"><Link href={`/spaces/${s.id}`} className="rounded after:absolute after:inset-0 group-hover:underline">{s.title}</Link></h3>
        <p className="mt-0.5 text-sm text-soft">{s.area}, {s.is_covered ? "covered" : "open air"}</p>
        <div className="mt-2 flex items-center gap-2.5"><Rating avg={s.rating_avg} count={s.rating_count} />{s.is_demo && <DemoBadge />}</div>
        <div className="mt-auto flex items-end justify-between pt-3"><p className="nums"><span className="text-lg font-semibold">{rupees(s.price_hourly)}</span><span className="text-sm text-soft"> / hour, {rupees(s.price_daily)} / day</span></p>{children && <div className="relative">{children}</div>}</div>
      </div>
    </article>
  );
}
