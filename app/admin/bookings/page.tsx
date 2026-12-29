import type { Metadata } from "next";
import Link from "next/link";
import { AdminTable } from "@/components/admin/table";
import { CancelButton, canCancel } from "@/components/booking-row";
import { PageHeader, StatusBadge } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { BOOKING_STATUS } from "@/lib/constants";
import { rupees } from "@/lib/format";
import { listBookings } from "@/lib/services/bookings";
import { formatDay, formatRange } from "@/lib/time";

export const metadata: Metadata = { title: "Booking management" };

export default async function AdminBookings() {
  const user = await requirePage("admin");
  const bookings = await listBookings(user);
  return (
    <><PageHeader title="Booking management">The latest 500 bookings. Upcoming ones can be cancelled with a full simulated refund.</PageHeader>
      <AdminTable noun="booking" placeholder="Search by reference, space or person" groups={BOOKING_STATUS} head={["Booking", "Time", "Driver", "Owner", "Amount", "Status", ""]} rows={bookings.map((b) => ({
        id: b.id, text: `${b.reference} ${b.title} ${b.driver_name} ${b.owner_name} ${b.vehicle_number}`, group: b.status,
        cells: [
          <div key="b"><p className="font-medium">{b.reference}</p><Link href={`/spaces/${b.space_id}`} className="rounded text-sm text-soft hover:underline">{b.title}</Link></div>,
          <div key="t">{formatDay(b.start_at)}<p className="text-sm text-soft">{formatRange(b.start_at, b.end_at)}</p></div>, b.driver_name, b.owner_name,
          <div key="a">{rupees(b.total_amount)}{b.refund_amount > 0 && <p className="text-sm text-soft">{rupees(b.refund_amount)} refunded</p>}</div>,
          <StatusBadge key="s" status={b.status} />, canCancel(b) ? <CancelButton key="c" b={b} role="admin" /> : null,
        ],
      }))} /></>
  );
}
