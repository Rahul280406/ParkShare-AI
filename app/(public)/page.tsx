import Link from "next/link";
import { BadgeCheck, CalendarClock, ChevronDown, EyeOff, Flag, IndianRupee, LockKeyhole, MapPinned, Route, SlidersHorizontal, WalletCards } from "lucide-react";
import { FeaturedCard } from "@/components/featured-card";
import { HeroMap } from "@/components/landing/hero-map";
import { Reveal } from "@/components/landing/reveal";
import { ScoreDemo } from "@/components/landing/score-demo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { asUser } from "@/lib/db";
import { plural } from "@/lib/format";
import { addDays, toInstant, todayIst } from "@/lib/time";
import type { SpaceResult } from "@/lib/types";

export const dynamic = "force-dynamic";

async function load() {
  const day = addDays(todayIst(), 1);
  return asUser(null, async (q) => {
    const spaces = await q.query<SpaceResult>("select * from search_spaces(12.9716, 77.5946, 30, $1, $2)", [toInstant(day, "11:00"), toInstant(day, "13:00")]);
    const [{ reviews }] = await q.query<{ reviews: number }>("select count(*) as reviews from reviews");
    return { spaces, reviews };
  });
}

export default async function Landing() {
  const { spaces, reviews } = await load();
  const seen = new Set<string>();
  const featured = [...spaces].sort((a, b) => (b.rating_avg ?? 0) * Math.min(b.rating_count, 5) - (a.rating_avg ?? 0) * Math.min(a.rating_count, 5))
    .filter((s) => !seen.has(s.area) && seen.add(s.area)).slice(0, 3);
  const hero = spaces.filter((s) => s.is_available).slice(0, 16);
  const demo = spaces.some((s) => s.is_demo);
  const prices = spaces.filter((s) => s.vehicle_types.includes("car")).map((s) => s.price_hourly).sort((a, b) => a - b);

  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="wrap-page grid items-center gap-10 py-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14 lg:py-16">
          <div>
            <h1 className="text-[clamp(2.4rem,5.2vw,4rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-forest">Your Parking Space Can Work Smarter.</h1>
            <p className="mt-5 max-w-md text-lg text-soft">Discover, share and reserve convenient parking spaces around you with intelligent recommendations.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/explore">Find Parking</Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/register?role=owner">Share Your Parking Space</Link></Button>
            </div>
            <p className="mt-6 text-[15px] text-soft">Starting in Bengaluru. Browse without an account.</p>
          </div>
          <HeroMap spaces={hero} />
        </div>
      </section>

      <section className="wrap-page py-16 lg:py-22">
        <Reveal><h2 className="max-w-xl text-3xl font-semibold sm:text-4xl">A bay that sits empty at 9 is a bay someone needs at 9.</h2></Reveal>
        <div className="mt-10 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <Reveal className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <p className="text-sm font-medium text-soft">One bay, one weekday</p>
            <div className="mt-5 space-y-5">
              <Lane label="Apartment owner is at work" sub="Bay is free 9 AM to 6 PM" from={9} to={18} className="bg-[#a9d6c1]" />
              <Lane label="Office worker nearby" sub="Needs parking 9 AM to 5 PM" from={9} to={17} className="border-2 border-forest bg-lime" />
            </div>
            <div className="nums mt-2 flex justify-between text-xs text-soft" aria-hidden><span>12 AM</span><span>6 AM</span><span>Noon</span><span>6 PM</span><span>12 AM</span></div>
          </Reveal>
          <Reveal delay={0.08}>
            <ol className="grid h-full content-between gap-6 rounded-2xl bg-mint p-6 sm:p-8">
              {[["Tell us where and when", "Enter your destination, date, times and vehicle."], ["See ranked, explained matches", "Spaces that cannot cover your whole time are left out. The rest are scored and the reasons are shown."], ["Reserve it", "The bay is held for you. The exact address appears once the booking is confirmed."]].map(([t, d], i) => (
                <li key={t} className="grid grid-cols-[auto_1fr] gap-4"><span className="nums grid size-9 place-items-center rounded-[10px] bg-forest font-semibold text-white">{i + 1}</span><div><h3 className="font-semibold">{t}</h3><p className="mt-1 text-[15px] text-soft">{d}</p></div></li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="wrap-page grid gap-12 py-16 md:grid-cols-2 lg:py-22">
          <Benefits title="For owners" cta="Share your space" href="/register?role=owner" items={[
            [IndianRupee, "Earn from idle hours", "Set hourly and daily prices. A daily cap keeps long stays fair."],
            [CalendarClock, "Stay in control", "Choose the days and hours, approve each request yourself, or pause the listing."],
            [EyeOff, "Keep your address private", "The public map shows an approximate pin. Only a driver with a confirmed booking sees the address."]]} />
          <Benefits title="For drivers" cta="Find parking" href="/explore" items={[
            [Route, "Stop circling", "Know where you will park before you leave, and what it will cost."],
            [SlidersHorizontal, "Ranked for what you care about", "Choose nearest, cheapest, most secure or a balance of all."],
            [WalletCards, "Fair cancellation", "Free until two hours before the start, and 50% back after that."]]} />
        </div>
      </section>

      <section className="wrap-page py-16 lg:py-22">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl font-semibold sm:text-4xl">Well-rated spaces</h2>{demo && <p className="mt-2 text-soft">Listings marked Demo are sample data for this project.</p>}</div><Button asChild variant="outline"><Link href="/explore">See all on the map</Link></Button></div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{featured.map((s, i) => <Reveal key={s.id} delay={i * 0.06} className="grid"><FeaturedCard s={s} /></Reveal>)}</div>
        {!featured.length && <p className="mt-6 text-soft">No spaces are listed yet. Be the first to share one.</p>}
      </section>

      <section className="bg-forest text-white">
        <div className="wrap-page grid items-center gap-12 py-16 lg:grid-cols-[1fr_1.1fr] lg:py-22">
          <div>
            <h2 className="text-3xl font-semibold sm:text-4xl">You can see why a space is on top.</h2>
            <p className="mt-4 max-w-md text-lg text-white/80">Every space gets a score from 0 to 100 for distance, price, time fit and quality. Your preference sets how much each one counts.</p>
            <p className="mt-4 max-w-md text-white/80">It is a published formula, not a trained prediction model, so the same search always gives the same answer.</p>
            <Link href="/how-it-works#scoring" className="mt-6 inline-block rounded font-medium text-lime underline-offset-4 hover:underline">Read how scoring works</Link>
          </div>
          <div><ScoreDemo /><p className="mt-3 text-sm text-white/70">Example spaces with the real weights. Change the preference to reorder them.</p></div>
        </div>
      </section>

      <section className="wrap-page py-16 lg:py-20">
        <div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl font-semibold">On the platform now</h2>{demo && <Badge tone="amber">Includes demo data</Badge>}</div>
        <dl className="mt-7 grid grid-cols-2 gap-y-8 border-y border-line py-8 lg:grid-cols-4">
          {[[String(spaces.length), "active spaces"], [String(new Set(spaces.map((s) => s.area)).size), "localities covered"], [prices.length ? `₹${prices[Math.floor(prices.length / 2)]}` : "–", "median hourly price for a car"], [String(reviews), "reviews from completed bookings"]].map(([v, l]) => (
            <div key={l} className="flex flex-col-reverse px-1"><dt className="text-[15px] text-soft">{l}</dt><dd className="nums text-4xl font-semibold tracking-tight text-forest">{v}</dd></div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-soft">Counted from the database when this page loads.</p>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="wrap-page py-16 lg:py-22">
          <h2 className="max-w-lg text-3xl font-semibold sm:text-4xl">Built so strangers can share a driveway</h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {([[BadgeCheck, "Verified owners", "An administrator reviews each owner's claim to the property before the badge appears."], [LockKeyhole, "One bay, one booking", "The database itself refuses two confirmed bookings that overlap."], [MapPinned, "Address after booking", "Homes are not exposed on the public map."], [Flag, "Report a problem", "Every listing has a report button that reaches an administrator."]] as const).map(([Icon, t, d]) => (
              <div key={t}><Icon className="size-6 text-leaf" aria-hidden /><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-1 text-[15px] text-soft">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap-page py-16 lg:py-22">
        <div className="flex flex-wrap items-center gap-3"><h2 className="text-3xl font-semibold">What people could say</h2><Badge tone="amber">Sample content</Badge></div>
        <p className="mt-2 text-soft">These quotes are written for the demonstration. They are not from real customers.</p>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[["My flat's bay was empty all day. Now it pays for the maintenance bill.", "Sample owner, HSR Layout"], ["I know where I am parking before the meeting starts. That is the whole point.", "Sample driver, Indiranagar"], ["Fourteen unused bays in our community, and the office next door needs them.", "Sample association, Hebbal"]].map(([q, a]) => (
            <figure key={a} className="flex flex-col justify-between rounded-card border border-line bg-surface p-6"><blockquote className="text-lg leading-snug">{q}</blockquote><figcaption className="mt-5 text-sm text-soft">{a}</figcaption></figure>
          ))}
        </div>
      </section>

      <section className="wrap-page grid gap-8 pb-20 lg:grid-cols-[1fr_1.7fr]">
        <h2 className="text-3xl font-semibold">Questions</h2>
        <div className="divide-y divide-line border-y border-line">
          {[["Does ParkShare take real payments?", "No. Checkout is a demonstration. It never asks for card or UPI details, and refunds are simulated too."],
            ["Is the distance the driving distance?", "No. It is an estimate in a straight line between your destination and the approximate pin. The road distance is longer."],
            ["What happens if two people book at the same moment?", "One booking is confirmed. The other person sees that the time was just taken. The database enforces this, so it holds under heavy traffic."],
            ["Can I book overnight?", "Not yet. A booking starts and ends on the same day. A space can be open until midnight."],
            ["Does it use machine learning?", "Not today. Ranking uses a transparent weighted formula. Availability prediction and price suggestions are planned extensions."],
            ["Who can share a space?", "Home owners, apartment communities, offices and commercial properties, as long as they have the right to offer the bay."]].map(([q, a]) => (
            <details key={q} className="group py-4"><summary className="flex list-none items-center justify-between gap-4 rounded font-medium [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-4.5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden /></summary><p className="mt-2 max-w-2xl text-soft">{a}</p></details>
          ))}
        </div>
      </section>
      <p className="sr-only">{plural(spaces.length, "space")} available on ParkShare.</p>
    </>
  );
}

function Lane({ label, sub, from, to, className }: { label: string; sub: string; from: number; to: number; className: string }) {
  return (
    <div><div className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-[15px]"><span className="font-medium">{label}</span><span className="text-soft">{sub}</span></div>
      <div className="relative h-9 overflow-hidden rounded-lg bg-[#e9ede9]"><div className={`absolute inset-y-0 rounded-md ${className}`} style={{ left: `${(from / 24) * 100}%`, width: `${((to - from) / 24) * 100}%` }} /></div></div>
  );
}
function Benefits({ title, items, cta, href }: { title: string; items: [React.ComponentType<{ className?: string }>, string, string][]; cta: string; href: string }) {
  return (
    <div>
      <h2 className="text-2xl font-semibold sm:text-3xl">{title}</h2>
      <ul className="mt-6 space-y-6">{items.map(([Icon, t, d]) => <li key={t} className="grid grid-cols-[auto_1fr] gap-4"><span className="grid size-10 place-items-center rounded-[10px] bg-mint text-forest"><Icon className="size-5" /></span><div><h3 className="font-semibold">{t}</h3><p className="mt-0.5 text-[15px] text-soft">{d}</p></div></li>)}</ul>
      <Button asChild variant="outline" className="mt-7"><Link href={href}>{cta}</Link></Button>
    </div>
  );
}
