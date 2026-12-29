import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, Clock3, LockKeyhole, Navigation } from "lucide-react";
import { CancelButton, canCancel } from "@/components/booking-row";
import { LocationMap } from "@/components/map/static-map";
import { ReportDialog } from "@/components/report-form";
import { ReviewDialog } from "@/components/review-dialog";
import { SpaceImage } from "@/components/space-art";
import { Button } from "@/components/ui/button";
import { Card, DemoBadge, StatusBadge } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { VEHICLES } from "@/lib/constants";
import { rupees } from "@/lib/format";
import { getBooking } from "@/lib/services/bookings";
import { exactLocation } from "@/lib/services/spaces";
import { duration, formatDate, formatDay, formatRange, hoursBetween } from "@/lib/time";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Booking details" };
const PAYMENT: Record<string, string> = { simulated_paid: "Paid (simulated)", simulated_refund: "Refunded in full (simulated)", simulated_partial_refund: "Partly refunded (simulated)" };

export default async function BookingDetails({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const user = await requirePage("driver");
  const { id } = await params;
  const b = uuid.safeParse(id).success ? await getBooking(user, id) : null;
  if (!b) notFound();
  const place = await exactLocation(user.id, b.space_id); // the database returns it only for confirmed bookings
  const isNew = (await searchParams).new === "1";
  const facts = [["Reference", b.reference], ["Date", formatDay(b.start_at)], ["Time", `${formatRange(b.start_at, b.end_at)} (${duration(hoursBetween(b.start_at, b.end_at))})`], ["Vehicle", `${VEHICLES[b.vehicle_type]}${b.vehicle_number ? `, ${b.vehicle_number}` : ""}`], ["Hosted by", b.owner_name], ["Total", rupees(b.total_amount)], ["Payment", PAYMENT[b.payment_status]], ...(b.refund_amount ? [["Refund", rupees(b.refund_amount)]] : []), ["Booked on", formatDate(b.created_at)]];
  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/driver/bookings" className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden />My bookings</Link>
      {isNew && ["confirmed", "pending"].includes(b.status) && <div role="status" className="mt-4 flex gap-3 rounded-card bg-lime/50 p-5">{b.status === "confirmed" ? <CircleCheck className="mt-0.5 size-5.5 shrink-0 text-forest" aria-hidden /> : <Clock3 className="mt-0.5 size-5.5 shrink-0 text-forest" aria-hidden />}<div><p className="text-lg font-semibold">{b.status === "confirmed" ? "Your parking is confirmed" : "Request sent to the owner"}</p><p>{b.status === "confirmed" ? "The address and entry details are below." : "We will notify you when the owner answers. The time is not held until then."}</p></div></div>}
      <div className="mt-5 flex flex-wrap items-center gap-3"><h1 className="text-3xl font-semibold">{b.title}</h1><StatusBadge status={b.status} />{b.is_demo && <DemoBadge />}</div>
      {b.status_reason && <p className="mt-1.5 text-soft">Reason: {b.status_reason}</p>}
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card className="overflow-hidden">
          {place ? <><LocationMap at={place} className="h-64" /><div className="p-5"><h2 className="font-semibold">Exact address</h2><p className="mt-1">{place.address}</p>{place.access_instructions && <><h3 className="mt-4 font-semibold">Getting in</h3><p className="mt-1 whitespace-pre-line">{place.access_instructions}</p></>}<Button asChild variant="outline" size="sm" className="mt-4"><a href={`https://www.openstreetmap.org/directions?to=${place.lat}%2C${place.lng}`} target="_blank" rel="noreferrer"><Navigation className="size-4" aria-hidden />Directions on OpenStreetMap</a></Button></div></>
            : <><SpaceImage photo={b.photo} type={b.parking_type} covered={b.is_covered} title={b.title} className="aspect-[2/1]" /><p className="flex gap-2.5 p-5 text-[15px] text-soft"><LockKeyhole className="mt-0.5 size-4.5 shrink-0" aria-hidden />The exact address is shown only for a confirmed booking.</p></>}
        </Card>
        <Card className="h-fit p-5"><dl className="nums divide-y divide-line">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-5 py-2.5 text-[15px] first:pt-0"><dt className="shrink-0 text-soft">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">{canCancel(b) && <CancelButton b={b} role="driver" />}{b.status === "completed" && !b.reviewed && <ReviewDialog bookingId={b.id} title={b.title} />}<Button asChild variant="outline" size="sm"><Link href={`/spaces/${b.space_id}`}>View listing</Link></Button><ReportDialog signedIn bookingId={b.id} spaceId={b.space_id} category="booking" label="Report a problem" /></div>
        </Card>
      </div>
    </div>
  );
}
