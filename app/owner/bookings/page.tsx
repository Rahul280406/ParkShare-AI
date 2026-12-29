import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { BookingRow } from "@/components/booking-row";
import { StatusFilter, countBy } from "@/components/status-filter";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import type { BookingStatus } from "@/lib/constants";
import { listBookings } from "@/lib/services/bookings";

export const metadata: Metadata = { title: "Bookings" };
const SHOWN: BookingStatus[] = ["confirmed", "completed", "cancelled", "rejected"];

export default async function OwnerBookings({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requirePage("owner");
  const status = (await searchParams).status ?? "confirmed";
  const all = (await listBookings(user)).filter((b) => SHOWN.includes(b.status));
  const list = all.filter((b) => status === "all" || b.status === status);
  if (status === "confirmed") list.reverse();
  return <><PageHeader title="Bookings">Confirmed bookings are listed with the next one first.</PageHeader><StatusFilter base="/owner/bookings?status=all" current={status === "all" ? undefined : status} options={SHOWN} counts={countBy(all)} />{list.length ? <div className="space-y-3">{list.map((b) => <BookingRow key={b.id} b={b} role="owner" />)}</div> : <EmptyState icon={CalendarCheck} title="No bookings here">Choose another status to see more.</EmptyState>}</>;
}
