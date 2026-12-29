import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Star } from "lucide-react";
import { cn } from "@/lib/format";
import { BOOKING_STATUS, type BookingStatus } from "@/lib/constants";
import { Button } from "./button";

export function Card({ className, ...p }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-card border border-line bg-surface shadow-card", className)} {...p} />;
}

const tones = {
  neutral: "bg-[#eef1ee] text-[#48534c]", green: "bg-mint text-forest", lime: "bg-lime/55 text-forest-dark",
  amber: "bg-[#fbf0d9] text-warn", red: "bg-[#f9e6e3] text-danger", outline: "border border-line bg-surface text-soft",
};
export function Badge({ tone = "neutral", className, ...p }: React.ComponentProps<"span"> & { tone?: keyof typeof tones }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-medium whitespace-nowrap", tones[tone], className)} {...p} />;
}
export const DemoBadge = () => <Badge tone="amber" title="Sample content for demonstration. Not a real listing or person.">Demo</Badge>;
const bookingTone: Record<BookingStatus, keyof typeof tones> = { pending: "amber", confirmed: "green", completed: "neutral", rejected: "red", cancelled: "red" };
export const StatusBadge = ({ status }: { status: BookingStatus }) => <Badge tone={bookingTone[status]}>{BOOKING_STATUS[status]}</Badge>;

export function Rating({ avg, count, className }: { avg: number | null; count: number; className?: string }) {
  if (!count || avg == null) return <span className={cn("text-sm text-soft", className)}>No reviews yet</span>;
  return (
    <span className={cn("nums inline-flex items-center gap-1 text-sm", className)}>
      <Star className="size-3.5 fill-[#e2a52b] text-[#e2a52b]" aria-hidden />
      <span className="font-medium">{avg.toFixed(1)}</span><span className="sr-only">out of 5</span><span className="text-soft">({count})</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) { return <div className={cn("animate-pulse rounded-lg bg-[#e6ebe7]", className)} aria-hidden />; }

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: React.ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-[#cfd9d2] bg-surface px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-mint text-forest"><Icon className="size-5.5" aria-hidden /></span>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      {children && <div className="mt-1.5 max-w-sm text-[15px] text-soft">{children}</div>}
      {action && <Button asChild className="mt-5"><Link href={action.href}>{action.label}</Link></Button>}
    </div>
  );
}

export function PageHeader({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-[26px] leading-tight font-semibold sm:text-3xl">{title}</h1>{children && <p className="mt-1.5 max-w-2xl text-[15px] text-soft">{children}</p>}</div>
      {action}
    </header>
  );
}

export function Stat({ label, value, note, href }: { label: string; value: React.ReactNode; note?: React.ReactNode; href?: string }) {
  const body = (<><p className="text-sm text-soft">{label}</p><p className="nums mt-1 text-2xl font-semibold tracking-tight">{value}</p>{note && <p className="mt-0.5 text-sm text-soft">{note}</p>}</>);
  return href
    ? <Link href={href} className="group rounded-card border border-line bg-surface p-4.5 shadow-card transition-colors hover:border-[#b9c9bf]">{body}</Link>
    : <Card className="p-4.5">{body}</Card>;
}

export function SectionTitle({ title, href, link = "View all" }: { title: string; href?: string; link?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">{title}</h2>
      {href && <Link href={href} className="inline-flex items-center gap-1 rounded text-sm font-medium text-forest hover:underline">{link}<ArrowRight className="size-3.5" aria-hidden /></Link>}
    </div>
  );
}
