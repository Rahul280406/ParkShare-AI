import type { Metadata } from "next";
import Link from "next/link";
import config from "@/recommender/config.json";
import { Button } from "@/components/ui/button";
import { CRITERIA } from "@/components/score";
import { PREFERENCES } from "@/lib/constants";
import type { Weights } from "@/lib/types";

export const metadata: Metadata = { title: "How it works" };

const Steps = ({ items }: { items: [string, string][] }) => (
  <ol className="mt-6 grid gap-x-10 gap-y-7 sm:grid-cols-2">{items.map(([t, d], i) => <li key={t} className="grid grid-cols-[auto_1fr] gap-4"><span className="nums grid size-8 place-items-center rounded-lg bg-mint font-semibold text-forest">{i + 1}</span><div><h3 className="font-semibold">{t}</h3><p className="mt-1 text-soft">{d}</p></div></li>)}</ol>
);

export default function HowItWorks() {
  const parts = Object.keys(CRITERIA) as (keyof Weights)[];
  return (
    <div className="wrap-page max-w-[1000px] py-14 lg:py-20">
      <h1 className="text-4xl font-semibold sm:text-5xl">How ParkShare works</h1>
      <section id="drivers" className="mt-12 scroll-mt-24"><h2 className="text-2xl font-semibold">For drivers</h2>
        <Steps items={[["Search", "Enter a destination, date, start and end time, and your vehicle."], ["Compare", "Look at ranked spaces in a list or on the map. Each one shows its price for your time and why it fits."], ["Book", "Some spaces confirm at once. Others wait for the owner's approval."], ["Park", "The exact address and entry instructions appear in your confirmed booking."], ["Review", "Rate the space after the booking ends. Only real, completed bookings can be reviewed."]]} />
        <h3 className="mt-9 font-semibold">Cancelling</h3><p className="mt-1 max-w-2xl text-soft">Cancel free of charge until 2 hours before the start. Later than that, half the amount is refunded. A booking cannot be cancelled after it starts. If the owner cancels, you get everything back.</p>
      </section>
      <section id="owners" className="mt-16 scroll-mt-24"><h2 className="text-2xl font-semibold">For owners</h2>
        <Steps items={[["List your space", "Add photos, vehicle types, security details, and mark the position on a map."], ["Set hours and prices", "Pick the days and times, an hourly price and a daily cap."], ["Choose how to accept", "Confirm bookings automatically or approve each one."], ["Get verified", "Describe your connection to the property. An administrator reviews it and adds a badge."]]} />
      </section>
      <section id="scoring" className="mt-16 scroll-mt-24"><h2 className="text-2xl font-semibold">How ranking works</h2>
        <p className="mt-3 max-w-2xl text-soft">First, spaces are removed if they are closed, booked, too far, above your price limit, or missing a price or location. Each remaining space gets four scores from 0 to 100:</p>
        <dl className="mt-6 grid gap-5 sm:grid-cols-2">
          {([["distance", "100 at your destination, falling to 0 at your maximum distance. Measured in a straight line."], ["price", "Higher when the hourly cost for your booking is further below your limit, or below ₹" + config.defaults.price_ceiling_hourly + " when you set none."], ["availability", "Starts at 60 because your time is covered. Free time before and after your booking adds up to 40 more."], ["quality", "Security features, ratings, a roof and a verified owner. A few ratings count less than many."]] as const).map(([k, d]) => (
            <div key={k} className="rounded-card border border-line bg-surface p-5"><dt className="flex items-center gap-2 font-semibold"><span className="size-2.5 rounded-[3px]" style={{ background: CRITERIA[k].color }} aria-hidden />{CRITERIA[k].label}</dt><dd className="mt-1.5 text-[15px] text-soft">{d}</dd></div>
          ))}
        </dl>
        <h3 className="mt-9 font-semibold">Weights for each preference</h3>
        <div role="region" aria-label="Weights for each preference" tabIndex={0} className="mt-3 overflow-x-auto rounded-card border border-line bg-surface"><table className="nums w-full min-w-[480px] text-left text-[15px]"><thead><tr className="border-b border-line text-sm text-soft"><th className="px-4 py-3 font-medium">Preference</th>{parts.map((k) => <th key={k} className="px-4 py-3 text-right font-medium">{CRITERIA[k].label}</th>)}</tr></thead>
          <tbody>{(Object.keys(PREFERENCES) as (keyof typeof PREFERENCES)[]).map((p) => <tr key={p} className="border-b border-line last:border-0"><th className="px-4 py-3 font-medium">{PREFERENCES[p].label}</th>{parts.map((k) => <td key={k} className="px-4 py-3 text-right">{Math.round(config.profiles[p][k] * 100)}%</td>)}</tr>)}</tbody></table></div>
        <p className="mt-4 max-w-2xl text-soft">The final score is each score times its weight, added together. This is a fixed formula. It does not learn from data and does not predict anything.</p>
      </section>
      <div className="mt-12 flex flex-wrap gap-3"><Button asChild><Link href="/explore">Find parking</Link></Button><Button asChild variant="outline"><Link href="/register?role=owner">Share your space</Link></Button></div>
    </div>
  );
}
