import Link from "next/link";
import { BOOKING_STATUS, type BookingStatus } from "@/lib/constants";
import { cn } from "@/lib/format";

/** Links that filter a booking list through the address bar, so a filter can be shared. */
export function StatusFilter({ base, current, options, counts }: { base: string; current?: string; options: BookingStatus[]; counts: Record<string, number> }) {
  const cls = (on: boolean) => cn("nums rounded-[10px] border px-3.5 py-2 text-sm", on ? "border-forest bg-mint font-medium text-forest" : "border-line bg-surface hover:bg-mint");
  return (
    <nav aria-label="Filter by status" className="mb-5 flex flex-wrap gap-2">
      <Link href={base} aria-current={!current ? "page" : undefined} className={cls(!current)}>All {options.reduce((s, o) => s + (counts[o] ?? 0), 0)}</Link>
      {options.map((o) => <Link key={o} href={`${base.split("?")[0]}?status=${o}`} aria-current={current === o ? "page" : undefined} className={cls(current === o)}>{BOOKING_STATUS[o]} {counts[o] ?? 0}</Link>)}
    </nav>
  );
}
export const countBy = (list: { status: string }[]) => list.reduce<Record<string, number>>((m, b) => ({ ...m, [b.status]: (m[b.status] ?? 0) + 1 }), {});
