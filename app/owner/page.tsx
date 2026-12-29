import Link from "next/link";
import { BadgeCheck, CirclePlus, Inbox, SquareParking } from "lucide-react";
import { BarChart } from "@/components/bar-chart";
import { BookingRow } from "@/components/booking-row";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, SectionTitle, Stat } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { rupees } from "@/lib/format";
import { getEarnings, listBookings } from "@/lib/services/bookings";
import { listOwnerSpaces } from "@/lib/services/spaces";

export default async function OwnerOverview() {
  const user = await requirePage("owner");
  const [spaces, bookings, earnings] = await Promise.all([listOwnerSpaces(user.id), listBookings(user), getEarnings(user.id)]);
  const pending = bookings.filter((b) => b.status === "pending").reverse();
  const upcoming = bookings.filter((b) => b.status === "confirmed").reverse();
  const reviews = spaces.reduce((s, x) => s + x.rating_count, 0);
  const rating = reviews ? spaces.reduce((s, x) => s + (x.rating_avg ?? 0) * x.rating_count, 0) / reviews : null;
  if (!spaces.length) return <><PageHeader title={`Welcome, ${user.full_name.split(" ")[0]}`} /><EmptyState icon={SquareParking} title="Share your first space" action={{ href: "/owner/spaces/new", label: "Add a parking space" }}>Add the location, hours and price. It takes about five minutes.</EmptyState></>;
  return (
    <>
      <PageHeader title={`Hello, ${user.full_name.split(" ")[0]}`} action={<Button asChild><Link href="/owner/spaces/new"><CirclePlus className="size-4" aria-hidden />Add a space</Link></Button>}>{pending.length ? `${pending.length} booking ${pending.length === 1 ? "request needs" : "requests need"} your answer.` : "No requests are waiting."}</PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Earned" value={rupees(earnings.total)} note="Simulated payments" href="/owner/earnings" /><Stat label="Expected from upcoming" value={rupees(earnings.upcoming)} href="/owner/bookings" />
        <Stat label="Visible spaces" value={`${spaces.filter((s) => s.status === "active").length} of ${spaces.length}`} href="/owner/spaces" /><Stat label="Average rating" value={rating ? rating.toFixed(1) : "–"} note={`${reviews} reviews`} href="/owner/reviews" />
      </div>
      {user.verification_status !== "verified" && <Card className="mt-5 flex flex-wrap items-center justify-between gap-4 p-5"><p className="flex items-center gap-3"><BadgeCheck className="size-5.5 text-leaf" aria-hidden />{user.verification_status === "pending" ? "Your verification request is being reviewed." : "Verified owners rank higher and earn trust sooner."}</p>{user.verification_status !== "pending" && <Button asChild variant="outline" size="sm"><Link href="/owner/profile">Get verified</Link></Button>}</Card>}
      <section className="mt-9"><SectionTitle title="Requests" href="/owner/requests" />{pending.length ? <div className="space-y-3">{pending.slice(0, 3).map((b) => <BookingRow key={b.id} b={b} role="owner" />)}</div> : <EmptyState icon={Inbox} title="No requests waiting">Requests appear here for spaces where you approve each booking.</EmptyState>}</section>
      <div className="mt-9 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0"><SectionTitle title="Next bookings" href="/owner/bookings" />{upcoming.length ? <div className="space-y-3">{upcoming.slice(0, 3).map((b) => <BookingRow key={b.id} b={b} role="owner" />)}</div> : <p className="text-soft">No confirmed bookings ahead.</p>}</section>
        <section><SectionTitle title="Earnings by month" href="/owner/earnings" /><Card className="p-5"><BarChart label="Earnings by month" data={earnings.months.map((m) => ({ label: monthName(m.month), value: m.amount, display: rupees(m.amount) }))} /></Card></section>
      </div>
    </>
  );
}
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
