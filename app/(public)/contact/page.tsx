import type { Metadata } from "next";
import Link from "next/link";
import { ReportForm } from "@/components/report-form";
import { Badge, Card } from "@/components/ui/display";
import { getProfile } from "@/lib/auth";
import { listMyReports } from "@/lib/services/members";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Contact and support" };
const LABEL = { open: "Received", in_review: "Being reviewed", resolved: "Resolved", dismissed: "Closed" } as Record<string, string>;

export default async function Contact() {
  const profile = await getProfile();
  const mine = profile ? await listMyReports(profile.id) : [];
  return (
    <div className="wrap-page grid gap-10 py-14 lg:grid-cols-[1fr_1.2fr] lg:py-20">
      <div>
        <h1 className="text-4xl font-semibold">Contact and support</h1>
        <p className="mt-4 max-w-md text-lg text-soft">Ask a question, or tell us about a problem with a listing, a booking or another member.</p>
        <h2 className="mt-9 font-semibold">Quick answers</h2>
        <ul className="mt-3 space-y-3 text-[15px] text-soft">
          <li>To cancel, open the booking in <Link className="font-medium text-forest hover:underline" href="/driver/bookings">My bookings</Link>.</li>
          <li>The exact address is inside your confirmed booking.</li>
          <li>To report a listing, use the report button on its page so we know which one it is.</li>
        </ul>
        {mine.length > 0 && <><h2 className="mt-9 font-semibold">Your messages</h2><ul className="mt-3 space-y-3">{mine.map((r) => <li key={r.id} className="rounded-xl border border-line bg-surface p-4"><div className="flex justify-between gap-3"><p className="font-medium">{r.subject}</p><Badge tone={r.status === "resolved" ? "green" : "neutral"}>{LABEL[r.status]}</Badge></div><p className="mt-1 text-sm text-soft">{formatDate(r.created_at)}</p>{r.admin_note && <p className="mt-2 text-sm">Reply: {r.admin_note}</p>}</li>)}</ul></>}
      </div>
      <Card className="h-fit p-6 sm:p-8"><ReportForm signedIn={Boolean(profile)} /></Card>
    </div>
  );
}
