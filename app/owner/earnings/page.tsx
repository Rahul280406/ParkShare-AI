import type { Metadata } from "next";
import { BarChart, RankBars } from "@/components/bar-chart";
import { Card, PageHeader, Stat } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { rupees } from "@/lib/format";
import { getEarnings } from "@/lib/services/bookings";

export const metadata: Metadata = { title: "Earnings" };

export default async function EarningsPage() {
  const user = await requirePage("owner");
  const e = await getEarnings(user.id);
  return (
    <><PageHeader title="Earnings">Estimates from completed bookings and kept cancellation fees. Payments are simulated, so nothing is paid out.</PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Earned so far" value={rupees(e.total)} /><Stat label="Expected from upcoming" value={rupees(e.upcoming)} /><Stat label="Hours shared" value={Math.round(e.hours)} note={`${e.bookings} completed bookings`} /><Stat label="Earned per shared hour" value={e.hours ? rupees(Math.round(e.total / e.hours)) : "–"} /></div>
      <div className="mt-6 grid gap-5 xl:grid-cols-2"><Card className="p-5 sm:p-6"><h2 className="mb-4 font-semibold">Last six months</h2><BarChart showAll height={240} label="Earnings by month" data={e.months.map((m) => ({ label: new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }), value: m.amount, display: rupees(m.amount) }))} /></Card>
        <Card className="p-5 sm:p-6"><h2 className="mb-4 font-semibold">By space</h2>{e.spaces.length ? <RankBars data={e.spaces.map((s) => ({ label: s.title, value: s.amount, display: `${rupees(s.amount)}, ${Math.round(s.hours)} hr` }))} /> : <p className="text-soft">Add a space to start earning.</p>}</Card></div></>
  );
}
