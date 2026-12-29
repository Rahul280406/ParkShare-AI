import type { Metadata } from "next";
import { Star } from "lucide-react";
import { Card, EmptyState, PageHeader, Rating } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";
import { plural } from "@/lib/format";
import { listOwnerReviews } from "@/lib/services/bookings";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Reviews" };

export default async function Reviews() {
  const user = await requirePage("owner");
  const reviews = await listOwnerReviews(user.id);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  return (
    <><PageHeader title="Reviews">Only drivers with a completed booking can review.</PageHeader>
      {!reviews.length ? <EmptyState icon={Star} title="No reviews yet">They appear here after your first completed bookings.</EmptyState> : (
        <div className="grid items-start gap-6 lg:grid-cols-[260px_1fr]">
          <Card className="p-5"><p className="nums text-5xl font-semibold tracking-tight">{avg.toFixed(1)}</p><p className="mt-1 text-soft">from {plural(reviews.length, "review")}</p>
            <ul className="mt-4 space-y-2">{[5, 4, 3, 2, 1].map((n) => { const c = reviews.filter((r) => r.rating === n).length; return <li key={n} className="nums grid grid-cols-[12px_1fr_28px] items-center gap-2.5 text-sm"><span>{n}</span><span className="h-2 overflow-hidden rounded-full bg-[#e9ede9]"><span className="block h-full rounded-full bg-leaf" style={{ width: `${(c / reviews.length) * 100}%` }} /></span><span className="text-right text-soft">{c}</span></li>; })}</ul></Card>
          <ul className="space-y-3">{reviews.slice(0, 60).map((r) => <li key={r.id}><Card className="p-4.5"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{r.author} <span className="font-normal text-soft">on {r.title}</span></p><span className="text-sm text-soft">{formatDate(r.created_at)}</span></div><div className="mt-1"><Rating avg={r.rating} count={1} className="[&>span:last-child]:hidden" /></div>{r.comment && <p className="mt-1.5">{r.comment}</p>}</Card></li>)}</ul>
        </div>)}</>
  );
}
