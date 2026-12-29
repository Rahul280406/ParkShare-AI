"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BadgeCheck, CalendarCheck, CalendarClock, CirclePlus, Compass, Ellipsis, Flag, Heart, History, House, Inbox, LayoutDashboard, Map, Sparkles, SquareParking, Star, UserRound, UsersRound, Wallet, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/format";
import type { Role } from "@/lib/types";
import { LogoutButton, NotificationBell } from "./account-menu";

type Item = readonly [href: string, label: string, icon: typeof House];
const NAV: Record<Role, Item[]> = {
  driver: [["/driver", "Overview", LayoutDashboard], ["/driver/find", "Find parking", Compass], ["/driver/recommended", "Recommended", Sparkles], ["/driver/bookings", "My bookings", CalendarCheck], ["/driver/map", "Parking map", Map], ["/driver/history", "Booking history", History], ["/driver/saved", "Saved parking", Heart], ["/driver/profile", "Profile", UserRound]],
  owner: [["/owner", "Overview", LayoutDashboard], ["/owner/spaces", "My spaces", SquareParking], ["/owner/requests", "Requests", Inbox], ["/owner/bookings", "Bookings", CalendarCheck], ["/owner/spaces/new", "Add a space", CirclePlus], ["/owner/availability", "Availability", CalendarClock], ["/owner/earnings", "Earnings", Wallet], ["/owner/reviews", "Reviews", Star], ["/owner/profile", "Profile", UserRound]],
  admin: [["/admin", "Overview", LayoutDashboard], ["/admin/users", "Users", UsersRound], ["/admin/spaces", "Listings", SquareParking], ["/admin/bookings", "Bookings", CalendarCheck], ["/admin/verification", "Verification", BadgeCheck], ["/admin/reports", "Reports and analytics", Flag]],
};
const TITLE = { driver: "Driver", owner: "Owner", admin: "Administrator" };

export function DashboardShell({ role, name, demo, children }: { role: Role; name: string; demo: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const items = NAV[role];
  // The longest matching address wins, so "Add a space" does not also light up "My spaces".
  const current = items.map(([h]) => h).filter((h) => path === h || (h !== `/${role}` && path.startsWith(h + "/"))).sort((a, b) => b.length - a.length)[0];
  const link = ([href, label, Icon]: Item) => (
    <Link key={href} href={href} onClick={() => setMore(false)} aria-current={href === current ? "page" : undefined}
      className={cn("flex h-10.5 items-center gap-3 rounded-[10px] px-3 text-[15px] transition-colors", href === current ? "bg-forest font-medium text-white" : "text-[#3b463f] hover:bg-mint")}>
      <Icon className="size-4.5 shrink-0" aria-hidden />{label}
    </Link>
  );
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface p-4 lg:flex">
        <Link href="/" className="mb-6 rounded-lg px-2 pt-1.5" aria-label="ParkShare AI home"><Logo /></Link>
        <nav aria-label="Dashboard" className="flex-1 space-y-1 overflow-y-auto">{items.map(link)}</nav>
        <div className="border-t border-line pt-3"><p className="truncate px-3 text-[15px] font-medium">{name}</p><p className="px-3 text-sm text-soft">{TITLE[role]} account{demo && ", demo"}</p><LogoutButton className="mt-1 w-full justify-start" /></div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-canvas/97 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="rounded-lg lg:hidden" aria-label="ParkShare AI home"><Logo /></Link>
          <p className="hidden text-[15px] text-soft lg:block">{items.find(([h]) => h === current)?.[1]}</p>
          <div className="flex items-center gap-1"><NotificationBell /><LogoutButton label={false} className="lg:hidden" /></div>
        </header>
        <main id="main" className="px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pb-12">{children}</main>
      </div>

      {more && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setMore(false)} />}
      {more && <nav id="more-menu" aria-label="More pages" className="fixed inset-x-0 bottom-16 z-50 space-y-1 rounded-t-2xl border-t border-line bg-surface p-4 lg:hidden">{items.slice(4).map(link)}</nav>}
      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-50 grid h-16 grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {items.slice(0, 4).map(([href, label, Icon]) => <Link key={href} href={href} onClick={() => setMore(false)} aria-current={href === current ? "page" : undefined} className={cn("flex flex-col items-center justify-center gap-1 text-[11px]", href === current ? "font-semibold text-forest" : "text-soft")}><Icon className="size-5" aria-hidden />{label}</Link>)}
        <button aria-expanded={more} aria-controls="more-menu" onClick={() => setMore(!more)} className={cn("flex flex-col items-center justify-center gap-1 text-[11px]", more || items.slice(4).some(([h]) => h === current) ? "font-semibold text-forest" : "text-soft")}>{more ? <X className="size-5" aria-hidden /> : <Ellipsis className="size-5" aria-hidden />}More</button>
      </nav>
    </div>
  );
}
