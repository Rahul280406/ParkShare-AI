import Link from "next/link";
import { CalendarCheck, Compass, MapPin } from "lucide-react";
import { BookingRow } from "@/components/booking-row";
import { FeaturedCard } from "@/components/featured-card";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, SectionTitle, Stat } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { PREFERENCES } from "@/lib/constants";
import { rupees } from "@/lib/format";
import { listBookings } from "@/lib/services/bookings";
import { listSaved } from "@/lib/services/spaces";
import { formatDay, formatRange } from "@/lib/time";

export default async function DriverOverview() {
  const user = await requirePage("driver");
  const [bookings, saved] = await Promise.all([listBookings(user), listSaved(user.id)]);
  const open = bookings.filter((b) => ["pending", "confirmed"].includes(b.status)).reverse();
  const done = bookings.filter((b) => b.status === "completed");
  const next = open.find((b) => b.status === "confirmed");
  const toReview = done.filter((b) => !b.reviewed);
  return (
    <>
      <PageHeader title={`Hello, ${user.full_name.split(" ")[0]}`} action={<Button asChild><Link href="/driver/find"><Compass className="size-4" aria-hidden />Find parking</Link></Button>}>{next ? "Your next parking is ready." : "Nothing booked yet for the coming days."}</PageHeader>
      {next && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-5 border-0 bg-forest p-6 text-white">
          <div><p className="text-white/75">Next up</p><p className="mt-1 text-2xl font-semibold">{next.title}</p><p className="nums mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1"><span>{formatDay(next.start_at)}, {formatRange(next.start_at, next.end_at)}</span><span className="inline-flex items-center gap-1 text-white/80"><MapPin className="size-4" aria-hidden />{next.area}</span></p></div>
          <Button asChild variant="accent"><Link href={`/driver/bookings/${next.id}`}>See address and entry details</Link></Button>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Upcoming" value={open.length} href="/driver/bookings" /><Stat label="Completed" value={done.length} href="/driver/history" />
        <Stat label="Spent on parking" value={rupees(bookings.filter((b) => ["completed", "cancelled"].includes(b.status)).reduce((s, b) => s + b.total_amount - b.refund_amount, 0))} note="Simulated payments" /><Stat label="Your preference" value={PREFERENCES[user.pref_profile].label} href="/driver/profile" />
      </div>
      <section className="mt-9"><SectionTitle title="Upcoming bookings" href="/driver/bookings" />
        {open.length ? <div className="space-y-3">{open.slice(0, 3).map((b) => <BookingRow key={b.id} b={b} role="driver" />)}</div> : <EmptyState icon={CalendarCheck} title="No upcoming bookings" action={{ href: "/driver/find", label: "Find parking" }}>Reserve a space and it will appear here.</EmptyState>}</section>
      {toReview.length > 0 && <section className="mt-9"><SectionTitle title="Waiting for your review" href="/driver/history" /><div className="space-y-3">{toReview.slice(0, 2).map((b) => <BookingRow key={b.id} b={b} role="driver" />)}</div></section>}
      {saved.length > 0 && <section className="mt-9"><SectionTitle title="Saved parking" href="/driver/saved" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{saved.slice(0, 4).map((s) => <FeaturedCard key={s.id} s={s} />)}</div></section>}
    </>
  );
}
