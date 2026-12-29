import type { Metadata } from "next";
import { Inbox } from "lucide-react";
import { BookingRow } from "@/components/booking-row";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { listBookings } from "@/lib/services/bookings";

export const metadata: Metadata = { title: "Booking requests" };

export default async function Requests() {
  const user = await requirePage("owner");
  const pending = (await listBookings(user)).filter((b) => b.status === "pending").reverse();
  return <><PageHeader title="Booking requests">Answer before the start time. Unanswered requests are declined automatically.</PageHeader>{pending.length ? <div className="space-y-3">{pending.map((b) => <BookingRow key={b.id} b={b} role="owner" />)}</div> : <EmptyState icon={Inbox} title="No requests waiting">You get requests only for spaces where &quot;Approve each booking myself&quot; is on.</EmptyState>}</>;
}
