import Link from "next/link";
import { Logo } from "@/components/logo";

const COLUMNS = [
  ["Drivers", [["/explore", "Explore parking"], ["/how-it-works", "How it works"], ["/register?role=driver", "Create a driver account"]]],
  ["Owners", [["/register?role=owner", "Share your space"], ["/how-it-works#owners", "How hosting works"], ["/how-it-works#scoring", "How ranking works"]]],
  ["ParkShare", [["/about", "About"], ["/contact", "Contact and support"], ["/login", "Log in"]]],
] as const;

export function Footer() {
  return (
    <footer className="mt-auto bg-forest-dark text-white">
      <div className="wrap-page grid gap-10 py-14 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div><Logo light /><p className="mt-4 max-w-xs text-[15px] text-white/75">Peer-to-peer parking for Bengaluru. A Computer Science Engineering academic project.</p></div>
        {COLUMNS.map(([title, links]) => (
          <nav key={title} aria-label={title}><p className="font-semibold">{title}</p><ul className="mt-3 space-y-2.5 text-[15px] text-white/75">{links.map(([href, label]) => <li key={href}><Link href={href} className="rounded hover:text-white hover:underline">{label}</Link></li>)}</ul></nav>
        ))}
      </div>
      <div className="border-t border-white/12"><p className="wrap-page py-5 text-sm text-white/70">Payments are simulated and listings marked Demo are sample data. Map data © OpenStreetMap contributors.</p></div>
    </footer>
  );
}
