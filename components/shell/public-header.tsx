"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/format";
import { LogoutButton } from "./account-menu";

const LINKS = [["/explore", "Explore parking"], ["/how-it-works", "How it works"], ["/about", "About"], ["/contact", "Support"]] as const;

export function PublicHeader({ home }: { home: string | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const actions = home
    ? <><LogoutButton /><Button asChild size="sm"><Link href={home}>My dashboard</Link></Button></>
    : <><Button asChild variant="ghost" size="sm"><Link href="/login">Log in</Link></Button><Button asChild size="sm"><Link href="/register">Create account</Link></Button></>;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="wrap-page flex h-16 items-center justify-between gap-6 !max-w-[1500px]">
        <Link href="/" className="rounded-lg" aria-label="ParkShare AI home"><Logo /></Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={cn("rounded-lg px-3 py-2 text-[15px] hover:bg-mint", path === href && "font-medium text-forest")}>{label}</Link>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">{actions}</div>
        <button className="grid size-10 place-items-center rounded-[10px] hover:bg-mint md:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Main" className="border-t border-line px-4 py-3 md:hidden" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
          {LINKS.map(([href, label]) => <Link key={href} href={href} className="block rounded-lg px-3 py-3 hover:bg-mint">{label}</Link>)}
          <div className="mt-2 flex gap-2 border-t border-line pt-3">{actions}</div>
        </nav>
      )}
    </header>
  );
}
