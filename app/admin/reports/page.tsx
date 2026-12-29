import type { Metadata } from "next";
import Link from "next/link";
import { ActionDialog } from "@/components/action-dialog";
import { BarChart, RankBars } from "@/components/bar-chart";
import { Badge, Card, PageHeader, Stat } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { BOOKING_STATUS, REPORT_CATEGORIES, type BookingStatus } from "@/lib/constants";
import { rupees } from "@/lib/format";
import { adminReports, platformStats, type AdminReport } from "@/lib/services/admin";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Reports and analytics" };
const STATE = { open: ["New", "amber"], in_review: ["In review", "neutral"], resolved: ["Resolved", "green"], dismissed: ["Dismissed", "outline"] } as const;

export default async function Reports() {
  const user = await requirePage("admin");
  const [reports, s] = await Promise.all([adminReports(user.id), platformStats(user.id)]);
  const total = s.statuses.reduce((n, x) => n + x.count, 0), count = (k: BookingStatus) => s.statuses.find((x) => x.status === k)?.count ?? 0;
  const active = reports.filter((r) => ["open", "in_review"].includes(r.status)), closed = reports.filter((r) => !["open", "in_review"].includes(r.status));
  return (
    <><PageHeader title="Reports and analytics">Complaints and support messages first, then how the platform is used.</PageHeader>
      <h2 className="mb-3 text-lg font-semibold">Needs an answer</h2>
      {active.length ? <div className="space-y-3">{active.map((r) => <ReportCard key={r.id} r={r} />)}</div> : <Card className="p-6 text-soft">Every report has been answered.</Card>}
      {closed.length > 0 && <details className="mt-4"><summary className="rounded text-sm font-medium text-forest">Show {closed.length} closed</summary><div className="mt-3 space-y-3">{closed.map((r) => <ReportCard key={r.id} r={r} />)}</div></details>}
      <h2 className="mt-10 mb-3 text-lg font-semibold">Analytics</h2><p className="-mt-2 mb-4 text-sm text-soft">Counted live from the database, demo data included.</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="All bookings" value={total} /><Stat label="Completed" value={total ? `${Math.round((count("completed") / total) * 100)}%` : "–"} /><Stat label="Cancelled" value={total ? `${Math.round((count("cancelled") / total) * 100)}%` : "–"} /><Stat label="Booking value" value={rupees(s.value)} note="Simulated" /></div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card className="p-5 sm:p-6 xl:col-span-2"><h3 className="font-semibold">When spaces are occupied</h3><p className="mb-4 text-sm text-soft">Confirmed and completed bookings covering each hour of the day</p><BarChart every={3} label="Bookings covering each hour" data={s.hours.map((h) => ({ label: h.hour === 0 ? "12 AM" : h.hour === 12 ? "Noon" : `${h.hour % 12} ${h.hour < 12 ? "AM" : "PM"}`, value: h.count, hint: "bookings" }))} /></Card>
        <Card className="p-5 sm:p-6"><h3 className="mb-4 font-semibold">Bookings by locality</h3><RankBars data={s.areas.map((a) => ({ label: a.area, value: a.count }))} /></Card>
        <Card className="p-5 sm:p-6"><h3 className="mb-4 font-semibold">Bookings by status</h3><RankBars data={(Object.keys(BOOKING_STATUS) as BookingStatus[]).map((k) => ({ label: BOOKING_STATUS[k], value: count(k) }))} /></Card>
      </div></>
  );
}
function ReportCard({ r }: { r: AdminReport }) {
  const [label, tone] = STATE[r.status];
  const act = (status: string) => ({ url: `/api/admin/reports/${r.id}`, method: "PATCH", body: { status }, reasonKey: "note" });
  return (
    <Card className="flex flex-wrap items-start justify-between gap-4 p-5">
      <div className="min-w-0 flex-1 basis-80"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{r.subject}</h3><Badge tone={tone}>{label}</Badge></div><p className="mt-0.5 text-sm text-soft">{REPORT_CATEGORIES[r.category as keyof typeof REPORT_CATEGORIES]}, {r.contact_name ?? "member"}{r.contact_email && ` (${r.contact_email})`}, {formatDate(r.created_at)}</p><p className="mt-2.5 max-w-[70ch] whitespace-pre-line">{r.details}</p>
        {(r.space_title || r.booking_reference) && <p className="mt-2 text-sm">{r.space_title && <Link href={`/spaces/${r.space_id}`} className="font-medium text-forest hover:underline">{r.space_title}</Link>}{r.booking_reference && ` Booking ${r.booking_reference}`}</p>}{r.admin_note && <p className="mt-2 rounded-lg bg-mint px-3 py-2 text-sm">Note: {r.admin_note}</p>}</div>
      {["open", "in_review"].includes(r.status) && <div className="flex flex-wrap gap-2">{r.status === "open" && <ActionDialog trigger="Start review" title="Start reviewing?" description="Shows other administrators that someone is on it." confirm="Start review" {...act("in_review")} success="Marked as in review" />}<ActionDialog trigger="Resolve" variant="primary" title="Resolve this report?" description="The member is notified with your note." reasonLabel="Note" confirm="Resolve" {...act("resolved")} success="Report resolved" /><ActionDialog trigger="Dismiss" variant="ghost" title="Dismiss this report?" description="Use this when no action is needed." reasonLabel="Note" confirm="Dismiss" {...act("dismissed")} success="Report dismissed" /></div>}
    </Card>
  );
}
