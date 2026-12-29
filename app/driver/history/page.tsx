import type { Metadata } from "next";
import { History } from "lucide-react";
import { BookingRow } from "@/components/booking-row";
import { StatusFilter, countBy } from "@/components/status-filter";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import type { BookingStatus } from "@/lib/constants";
import { listBookings } from "@/lib/services/bookings";

export const metadata: Metadata = { title: "Booking history" };
const PAST: BookingStatus[] = ["completed", "cancelled", "rejected"];

export default async function BookingHistory({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requirePage("driver");
  const { status } = await searchParams;
  const past = (await listBookings(user)).filter((b) => PAST.includes(b.status));
  const shown = past.filter((b) => !status || b.status === status);
  return (
    <><PageHeader title="Booking history">Completed, cancelled and declined bookings.</PageHeader>
      {past.length > 0 && <StatusFilter base="/driver/history" current={status} options={PAST} counts={countBy(past)} />}
      {shown.length ? <div className="space-y-3">{shown.map((b) => <BookingRow key={b.id} b={b} role="driver" />)}</div> : <EmptyState icon={History} title="Nothing here yet">Bookings move here when they end.</EmptyState>}</>
  );
}
