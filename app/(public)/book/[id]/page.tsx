import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Checkout } from "@/components/checkout";
import { SpaceImage } from "@/components/space-art";
import { Card, DemoBadge } from "@/components/ui/display";
import { getProfile, HOME } from "@/lib/auth";
import { VEHICLES, type Vehicle } from "@/lib/constants";
import { bookingPrice, rupees } from "@/lib/format";
import { getSpace } from "@/lib/services/spaces";
import { duration, formatDay, formatRange, minutesOf, toInstant } from "@/lib/time";
import { date, time, uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Review your booking" };

export default async function Book({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params;
  const q = await searchParams;
  if (!uuid.safeParse(id).success) notFound();
  const profile = await getProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(`/book/${id}?${new URLSearchParams(q)}`)}`);
  if (profile.role !== "driver") redirect(HOME[profile.role]);
  const details = await getSpace(profile.id, id);
  if (!details || details.space.status !== "active") notFound();
  const s = details.space;
  if (!date.safeParse(q.date).success || !time.safeParse(q.start).success || !time.safeParse(q.end).success
    || minutesOf(q.end) <= minutesOf(q.start) || !s.vehicle_types.includes(q.vehicle as Vehicle)) redirect(`/spaces/${id}`);
  const start = toInstant(q.date, q.start), end = toInstant(q.date, q.end);
  const hours = (minutesOf(q.end) - minutesOf(q.start)) / 60;
  const total = bookingPrice(s.price_hourly, s.price_daily, hours);
  const capped = s.price_hourly * hours > s.price_daily;
  return (
    <div className="wrap-page max-w-[1000px] py-8 lg:py-12">
      <Link href={`/spaces/${id}?${new URLSearchParams(q)}`} className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden />Change time</Link>
      <h1 className="mt-3 text-3xl font-semibold">Review your booking</h1>
      <div className="mt-7 grid gap-6 md:grid-cols-[1fr_360px]">
        <Checkout booking={{ space_id: id, date: q.date, start: q.start, end: q.end, vehicle: q.vehicle }} total={total} manual={s.manual_approval} />
        <Card className="h-fit overflow-hidden max-md:order-first">
          <SpaceImage photo={details.photos[0]?.path ?? null} type={s.parking_type} covered={s.is_covered} title={s.title} className="aspect-[2/1]" />
          <div className="p-5">
            <div className="flex items-start justify-between gap-2"><p className="font-semibold">{s.title}</p>{s.is_demo && <DemoBadge />}</div><p className="text-sm text-soft">{s.area}</p>
            <dl className="nums mt-4 space-y-2 border-t border-line pt-4 text-[15px]">
              {[["Date", formatDay(start)], ["Time", formatRange(start, end)], ["Vehicle", VEHICLES[q.vehicle as Vehicle]], [`${rupees(s.price_hourly)} × ${duration(hours)}`, rupees(Math.round(s.price_hourly * hours * 100) / 100)], ...(capped ? [["Daily price cap", `−${rupees(Math.round((s.price_hourly * hours - s.price_daily) * 100) / 100)}`]] : [])].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-soft">{k}</dt><dd className="text-right">{v}</dd></div>)}
              <div className="flex justify-between gap-4 border-t border-line pt-3 text-lg font-semibold"><dt>Total</dt><dd>{rupees(total)}</dd></div>
            </dl>
            <p className="mt-4 text-sm text-soft">Free cancellation until 2 hours before the start, then 50% back. {s.manual_approval && "If the owner declines, everything is refunded."}</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
