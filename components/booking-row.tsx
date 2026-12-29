import Link from "next/link";
import { Bike, Car, Truck } from "lucide-react";
import { ActionDialog } from "@/components/action-dialog";
import { ReviewDialog } from "@/components/review-dialog";
import { Card, DemoBadge, StatusBadge } from "@/components/ui/display";
import { VEHICLES } from "@/lib/constants";
import { rupees } from "@/lib/format";
import { duration, formatDay, formatRange, hoursBetween } from "@/lib/time";
import type { Booking, Role } from "@/lib/types";

const icons = { two_wheeler: Bike, car: Car, suv: Car, van: Truck };

export function canCancel(b: Booking) { return ["pending", "confirmed"].includes(b.status) && new Date(b.start_at).getTime() > Date.now(); }

/** Preview of cancellation_refund() in the database, which decides the real amount. */
function refundFor(b: Booking, role: Role) {
  const late = new Date(b.start_at).getTime() - Date.now() < 2 * 3600 * 1000;
  return role === "driver" && b.status === "confirmed" && late ? Math.round(b.total_amount * 50) / 100 : b.total_amount;
}

export function CancelButton({ b, role }: { b: Booking; role: Role }) {
  const refund = refundFor(b, role);
  return (
    <ActionDialog trigger="Cancel" variant="dangerOutline" title="Cancel this booking?" danger confirm="Cancel booking" url={`/api/bookings/${b.id}/cancel`}
      description={<>{b.title}, {formatDay(b.start_at)}, {formatRange(b.start_at, b.end_at)}. {role === "driver" ? (refund < b.total_amount ? `It starts in less than 2 hours, so 50% (${rupees(refund)}) is refunded.` : `The full ${rupees(refund)} is refunded.`) : `The driver gets the full ${rupees(refund)} back.`} Refunds are simulated.</>}
      reasonLabel="Reason" reasonRequired={role !== "driver"} success="Booking cancelled" />
  );
}

/** One booking, for drivers, owners and administrators. */
export function BookingRow({ b, role }: { b: Booking; role: Role }) {
  const Icon = icons[b.vehicle_type];
  const start = new Date(b.start_at);
  return (
    <Card className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:p-5">
      <div className="nums grid w-14 shrink-0 place-items-center rounded-xl bg-mint py-2 text-center text-forest" aria-hidden><span className="text-xs">{start.toLocaleDateString("en-IN", { month: "short", timeZone: "Asia/Kolkata" })}</span><span className="text-xl leading-tight font-semibold">{start.toLocaleDateString("en-IN", { day: "numeric", timeZone: "Asia/Kolkata" })}</span></div>
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{role === "driver" ? <Link href={`/driver/bookings/${b.id}`} className="rounded hover:underline">{b.title}</Link> : <Link href={`/spaces/${b.space_id}`} className="rounded hover:underline">{b.title}</Link>}</h3>
          <StatusBadge status={b.status} />{b.is_demo && <DemoBadge />}
        </div>
        <p className="nums mt-1 text-[15px]">{formatDay(b.start_at)}, {formatRange(b.start_at, b.end_at)} <span className="text-soft">({duration(hoursBetween(b.start_at, b.end_at))})</span></p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-soft"><Icon className="size-4" aria-hidden />{VEHICLES[b.vehicle_type]}{b.vehicle_number && `, ${b.vehicle_number}`}<span className="before:mr-1.5 before:content-['|']">{role === "driver" ? `Hosted by ${b.owner_name}` : `Driver ${b.driver_name}`}{role === "admin" && `, owner ${b.owner_name}`}</span><span className="before:mr-1.5 before:content-['|']">{b.reference}</span></p>
        {b.status_reason && b.status !== "completed" && <p className="mt-1 text-sm text-soft">Reason: {b.status_reason}</p>}
      </div>
      <div className="nums ml-auto text-right"><p className="text-lg font-semibold">{rupees(b.total_amount)}</p>{b.refund_amount > 0 && <p className="text-sm text-soft">{rupees(b.refund_amount)} refunded</p>}</div>
      <div className="flex gap-2 empty:hidden max-sm:w-full">
        {role === "owner" && b.status === "pending" && <>
          <ActionDialog trigger="Approve" variant="primary" title="Approve this request?" description={`${b.driver_name} gets the exact address. Other requests that overlap are declined.`} confirm="Approve" url={`/api/bookings/${b.id}/decision`} body={{ approve: true }} success="Booking confirmed" />
          <ActionDialog trigger="Decline" title="Decline this request?" description="The driver is told and gets a full simulated refund." confirm="Decline request" danger url={`/api/bookings/${b.id}/decision`} body={{ approve: false }} reasonLabel="Message to the driver" success="Request declined" /></>}
        {canCancel(b) && !(role === "owner" && b.status === "pending") && <CancelButton b={b} role={role} />}
        {role === "driver" && b.status === "completed" && !b.reviewed && <ReviewDialog bookingId={b.id} title={b.title} />}
      </div>
    </Card>
  );
}
