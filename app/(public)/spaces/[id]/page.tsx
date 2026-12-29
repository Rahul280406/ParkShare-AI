import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { BadgeCheck, CircleAlert, MapPin } from "lucide-react";
import { BookingPanel } from "@/components/booking-panel";
import { DayRuler, spanOf } from "@/components/day-ruler";
import { LocationMap } from "@/components/map/static-map";
import { ReportDialog } from "@/components/report-form";
import { SaveButton } from "@/components/save-button";
import { SpaceImage } from "@/components/space-art";
import { Badge, Card, DemoBadge, Rating } from "@/components/ui/display";
import { getProfile } from "@/lib/auth";
import { AMENITIES, OWNER_TYPES, PARKING_TYPES, SECURITY, VEHICLES, WEEKDAYS } from "@/lib/constants";
import { photoUrl } from "@/lib/format";
import { readSlot, type Params } from "@/lib/query";
import { getSpace } from "@/lib/services/spaces";
import { clock12, formatDate } from "@/lib/time";
import { uuid } from "@/lib/validation";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Params> };
async function load(id: string) {
  if (!uuid.safeParse(id).success) notFound();
  const profile = await getProfile();
  const details = await getSpace(profile?.id ?? null, id);
  if (!details) notFound();
  return { profile, details };
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { details } = await load((await params).id);
  return { title: details.space.title, description: `${details.space.area}, from ₹${details.space.price_hourly} an hour.` };
}

export default async function SpacePage({ params, searchParams }: Props) {
  const { profile, details } = await load((await params).id);
  const { space: s, availability, photos, reviews, owner } = details;
  const facts: [string, string][] = [
    ["Type", PARKING_TYPES[s.parking_type]], ["Roof", s.is_covered ? "Covered" : "Open air"],
    ["Fits", s.vehicle_types.map((v) => VEHICLES[v]).join(", ")],
    ["Security", s.security_features.map((f) => SECURITY[f]).join(", ") || "None listed"],
    ["Facilities", s.amenities.map((a) => AMENITIES[a]).join(", ") || "None listed"],
  ];
  return (
    <div className="wrap-page py-8 lg:py-10">
      {s.status !== "active" && <p className="mb-5 flex items-center gap-2 rounded-xl bg-[#fbf0d9] px-4 py-3 text-[15px] text-warn"><CircleAlert className="size-4.5 shrink-0" aria-hidden />This listing is not public right now. You can see it because you own it, booked it, or are an administrator.</p>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">{s.title}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px]"><span className="inline-flex items-center gap-1.5 text-soft"><MapPin className="size-4" aria-hidden />{s.area}, {s.city}</span><Rating avg={details.rating_avg} count={details.rating_count} />{s.is_demo && <DemoBadge />}</div>
        </div>
        <SaveButton id={s.id} saved={details.saved} canSave={profile?.role === "driver"} withLabel />
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
        <div className="min-w-0">
          <SpaceImage photo={photos[0]?.path ?? null} type={s.parking_type} covered={s.is_covered} title={s.title} className="aspect-[16/9] rounded-2xl border border-line" priority />
          {photos.length > 1 && <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">{photos.slice(1).map((p, i) => <li key={p.id} className="relative aspect-[4/3] overflow-hidden rounded-xl"><a href={photoUrl(p.path)} target="_blank" rel="noreferrer"><Image src={photoUrl(p.path)} alt={`Photo ${i + 2} of ${s.title}`} fill sizes="160px" unoptimized className="object-cover" /></a></li>)}</ul>}
          {!photos.length && <p className="mt-2 text-sm text-soft">Illustration. The owner has not added a photo.</p>}

          <p className="mt-7 max-w-[65ch] text-[17px] leading-relaxed whitespace-pre-line">{s.description}</p>
          <dl className="mt-7 divide-y divide-line border-y border-line">{facts.map(([k, v]) => <div key={k} className="grid grid-cols-[110px_1fr] gap-4 py-3 text-[15px]"><dt className="text-soft">{k}</dt><dd>{v}</dd></div>)}</dl>
          {s.restrictions && <div className="mt-6 rounded-xl bg-mint p-4"><h2 className="font-semibold">Rules for this space</h2><p className="mt-1 text-[15px] whitespace-pre-line">{s.restrictions}</p></div>}

          <section className="mt-10"><h2 className="text-xl font-semibold">Weekly hours</h2>
            <ul className="mt-4 space-y-2.5">{[1, 2, 3, 4, 5, 6, 0].map((d) => { const a = availability.find((x) => x.weekday === d); return <li key={d} className="grid grid-cols-[92px_1fr] items-center gap-3 text-[15px] sm:grid-cols-[92px_1fr_150px]"><span>{WEEKDAYS[d]}</span><DayRuler compact labels={false} open={a ? spanOf(a.start_time, a.end_time) : null} /><span className="nums text-soft max-sm:col-start-2 max-sm:-mt-1.5 max-sm:text-sm">{a ? `${clock12(a.start_time)} to ${clock12(a.end_time)}` : "Closed"}</span></li>; })}</ul>
          </section>

          <section className="mt-10"><h2 className="text-xl font-semibold">Location</h2><p className="mt-1 text-[15px] text-soft">Approximate area. The exact address is shown once a booking is confirmed.</p>
            <LocationMap at={{ lat: s.approx_lat, lng: s.approx_lng }} approximate className="mt-4 h-72 rounded-2xl border border-line" /></section>

          <section className="mt-10"><h2 className="text-xl font-semibold">Reviews</h2>
            {reviews.length ? <><p className="mt-1 text-[15px] text-soft">From drivers who completed a booking.{s.is_demo && " Demo listings have sample reviews."}</p><ul className="mt-4 divide-y divide-line border-y border-line">{reviews.slice(0, 8).map((r) => <li key={r.id} className="py-4"><div className="flex items-center justify-between gap-3"><p className="font-medium">{r.author}</p><span className="text-sm text-soft">{formatDate(r.created_at)}</span></div><p className="mt-0.5 text-sm"><span className="sr-only">{r.rating} out of 5</span><span className="tracking-wide text-[#c98a12]" aria-hidden>{"★".repeat(r.rating)}<span className="text-[#d6ddd8]">{"★".repeat(5 - r.rating)}</span></span></p>{r.comment && <p className="mt-1.5">{r.comment}</p>}</li>)}</ul></>
              : <p className="mt-2 text-soft">No reviews yet. Drivers can write one after a completed booking.</p>}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-22 lg:h-fit">
          <BookingPanel role={profile?.role ?? null} availability={availability} slot={readSlot(await searchParams, profile)} space={{ id: s.id, price_hourly: s.price_hourly, price_daily: s.price_daily, vehicle_types: s.vehicle_types, manual_approval: s.manual_approval, active: s.status === "active" }} />
          <Card className="p-5"><div className="flex items-center justify-between gap-3"><div><p className="font-semibold">{owner.display_name}</p><p className="text-sm text-soft">{OWNER_TYPES[owner.owner_type as keyof typeof OWNER_TYPES]}</p></div>{owner.is_verified ? <Badge tone="green"><BadgeCheck className="size-3.5" aria-hidden />Verified</Badge> : <Badge tone="outline">Not verified</Badge>}</div></Card>
          <ReportDialog signedIn={Boolean(profile)} spaceId={s.id} />
        </aside>
      </div>
    </div>
  );
}
