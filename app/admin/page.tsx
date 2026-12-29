import Link from "next/link";
import { BarChart, RankBars } from "@/components/bar-chart";
import { Badge, Card, PageHeader, SectionTitle, Stat } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { rupees } from "@/lib/format";
import { adminReports, platformStats } from "@/lib/services/admin";

export default async function AdminOverview() {
  const user = await requirePage("admin");
  const [s, reports] = await Promise.all([platformStats(user.id), adminReports(user.id)]);
  const open = reports.filter((r) => ["open", "in_review"].includes(r.status));
  return (
    <><PageHeader title="Platform overview">{s.pending_verification + open.length ? `${s.pending_verification} verification and ${open.length} report items need attention.` : "Nothing needs attention right now."}</PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Drivers" value={s.drivers} href="/admin/users" /><Stat label="Owners" value={s.owners} note={`${s.pending_verification} waiting for verification`} href="/admin/verification" /><Stat label="Active listings" value={s.active_spaces} note={`${s.total_spaces} in total`} href="/admin/spaces" /><Stat label="Booking value" value={rupees(s.value)} note="Simulated, includes demo data" href="/admin/bookings" /></div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[1.5fr_1fr]"><Card className="p-5 sm:p-6"><h2 className="mb-4 font-semibold">Bookings per week</h2><BarChart showAll label="Bookings per week" data={s.weeks.map((w) => ({ label: new Date(w.week).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), value: w.count }))} /></Card><Card className="p-5 sm:p-6"><h2 className="mb-4 font-semibold">Busiest localities</h2><RankBars data={s.areas.slice(0, 5).map((a) => ({ label: a.area, value: a.count, display: `${a.count} bookings` }))} /></Card></div>
      <section className="mt-8"><SectionTitle title="Open reports" href="/admin/reports" />{open.length ? <Card className="divide-y divide-line">{open.slice(0, 5).map((r) => <Link key={r.id} href="/admin/reports" className="flex items-center justify-between gap-4 p-4 hover:bg-canvas"><div className="min-w-0"><p className="font-medium">{r.subject}</p><p className="truncate text-sm text-soft">{r.details}</p></div><Badge tone={r.status === "open" ? "amber" : "neutral"}>{r.status === "open" ? "New" : "In review"}</Badge></Link>)}</Card> : <p className="text-soft">No open reports.</p>}</section></>
  );
}
