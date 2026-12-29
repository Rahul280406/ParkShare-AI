import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { BookingRow } from "@/components/booking-row";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { listBookings } from "@/lib/services/bookings";

export const metadata: Metadata = { title: "My bookings" };

export default async function MyBookings() {
  const user = await requirePage("driver");
  const open = (await listBookings(user)).filter((b) => ["pending", "confirmed"].includes(b.status)).reverse();
  return (
    <><PageHeader title="My bookings">Upcoming parking and requests waiting for an owner. Cancel free until 2 hours before the start.</PageHeader>
      {open.length ? <div className="space-y-3">{open.map((b) => <BookingRow key={b.id} b={b} role="driver" />)}</div> : <EmptyState icon={CalendarCheck} title="No upcoming bookings" action={{ href: "/driver/find", label: "Find parking" }}>Past and cancelled bookings are in your history.</EmptyState>}</>
  );
}
