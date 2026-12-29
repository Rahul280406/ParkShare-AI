"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Info, RotateCw, Scale, SearchX } from "lucide-react";
import config from "@/recommender/config.json";
import { Button } from "@/components/ui/button";
import { Badge, Card, DemoBadge, EmptyState, Rating, Skeleton } from "@/components/ui/display";
import { Chips, Switch } from "@/components/ui/form";
import { CRITERIA, ScoreBreakdown } from "@/components/score";
import { PARKING_TYPES, PREFERENCES, SECURITY, type Preference } from "@/lib/constants";
import { cn, km, plural, rupees } from "@/lib/format";
import type { Weights } from "@/lib/types";
import { Filters } from "./filters";
import { SearchBar } from "./search-bar";
import { detailsHref, useParkingSearch, type Query, type Result } from "./use-search";

const PARTS = Object.keys(CRITERIA) as (keyof Weights)[];
const percent = (w: Weights): Weights => ({ distance: Math.round(w.distance * 100), price: Math.round(w.price * 100), availability: Math.round(w.availability * 100), quality: Math.round(w.quality * 100) });

export function Recommender({ initial }: { initial: Query }) {
  const { query, results, recommendation: rec, loading, error, update, retry } = useParkingSearch(initial);
  const [compare, setCompare] = useState<string[]>([]);
  const byId = new Map(results.map((r) => [r.id, r]));
  const top = (rec?.ranked ?? []).slice(0, 5).map((r) => byId.get(r.id)).filter((r): r is Result => Boolean(r?.match));
  const compared = compare.map((id) => byId.get(id)).filter((r): r is Result => Boolean(r?.match));
  const left = Object.entries((rec?.excluded ?? []).reduce<Record<string, number>>((m, e) => ({ ...m, [e.reason]: (m[e.reason] ?? 0) + 1 }), {}));

  return (
    <>
      <Card className="p-4 sm:p-5"><SearchBar query={query} onChange={update}><div className="max-md:col-span-2"><Filters query={query} onChange={update} /></div></SearchBar></Card>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[1fr_320px]">
        <Card className="p-5 xl:sticky xl:top-20 xl:order-last">
          <Chips single label="What matters most?" options={Object.fromEntries(Object.entries(PREFERENCES).map(([k, v]) => [k, v.label])) as Record<Preference, string>} value={query.weights ? [] : [query.preference]} onChange={([preference]) => update({ preference, weights: undefined })} />
          <div className="mt-5"><Switch label="Set my own weights" checked={Boolean(query.weights)} onChange={(on) => update({ weights: on ? percent(config.profiles[query.preference]) : undefined })} /></div>
          {query.weights && <div className="mt-4 space-y-4">{PARTS.map((k) => <label key={k} className="block text-sm"><span className="flex justify-between"><span>{CRITERIA[k].label}</span><span className="nums text-soft">{rec ? Math.round(rec.weights[k] * 100) : 0}%</span></span><input type="range" min={0} max={100} value={query.weights![k]} onChange={(e) => { const w = { ...query.weights!, [k]: Number(e.target.value) }; if (PARTS.some((p) => w[p] > 0)) update({ weights: w }); }} className="mt-1.5 w-full accent-forest" /></label>)}</div>}
          <p className="mt-5 flex gap-2 border-t border-line pt-4 text-sm text-soft"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /><span>A weighted formula, not a trained AI model. <Link href="/how-it-works#scoring" className="font-medium text-forest hover:underline">How it works</Link></span></p>
          {rec && <p className="mt-2 text-xs text-soft">Scored {plural(results.length, "space")} with the {rec.engine === "fastapi" ? "Python service" : "built-in engine"} in {rec.compute_ms} ms.</p>}
        </Card>

        <div className="min-w-0 space-y-4" aria-busy={loading}>
          {error ? <Card className="flex flex-wrap items-center justify-between gap-3 p-5"><p>{error}</p><Button size="sm" variant="outline" onClick={retry}><RotateCw className="size-4" aria-hidden />Try again</Button></Card>
            : loading && !rec ? [1, 2, 3].map((i) => <Skeleton key={i} className="h-60 rounded-card" />)
              : !top.length ? <EmptyState icon={SearchX} title="Nothing suitable at this time">Try a different time or a longer distance. {left.length > 0 && "The reasons are listed below."}</EmptyState>
                : top.map((s, i) => (
                  <Card key={s.id} className={cn("p-5 transition-opacity sm:p-6", loading && "opacity-60", i === 0 && "border-forest")}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2">{i === 0 && <Badge tone="lime">Top recommendation</Badge>}{s.is_demo && <DemoBadge />}</div><h2 className="mt-1.5 text-xl font-semibold"><Link href={detailsHref(s.id, query)} className="rounded hover:underline">{s.title}</Link></h2><p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[15px] text-soft">{s.area}<Rating avg={s.rating_avg} count={s.rating_count} /></p></div>
                      <p className="nums text-right"><span className="text-4xl font-semibold tracking-tight text-forest">{s.match!.score.toFixed(1)}</span><span className="block text-sm text-soft">out of 100</span></p>
                    </div>
                    <div className="mt-5 grid gap-6 md:grid-cols-[1fr_1.15fr]">
                      <div><h3 className="text-sm font-medium">Why this space</h3><ul className="mt-2 space-y-1.5 text-[15px]">{s.match!.reasons.map((r) => <li key={r} className="flex gap-2"><Check className="mt-1 size-4 shrink-0 text-leaf" aria-hidden />{r}</li>)}{s.match!.cautions.map((c) => <li key={c} className="flex gap-2 text-soft"><Info className="mt-1 size-4 shrink-0" aria-hidden />{c}</li>)}</ul></div>
                      <div><h3 className="mb-2.5 text-sm font-medium">How the score adds up</h3><ScoreBreakdown scored={s.match!} weights={rec!.weights} /></div>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><p className="nums text-lg font-semibold">{rupees(s.match!.total_price)} <span className="text-sm font-normal text-soft">for your time</span></p>
                      <div className="flex gap-2"><Button variant="outline" size="sm" aria-pressed={compare.includes(s.id)} disabled={!compare.includes(s.id) && compare.length >= 3} onClick={() => setCompare((c) => (c.includes(s.id) ? c.filter((x) => x !== s.id) : [...c, s.id]))}><Scale className="size-4" aria-hidden />{compare.includes(s.id) ? "Comparing" : "Compare"}</Button><Button asChild size="sm"><Link href={detailsHref(s.id, query)}>View and book</Link></Button></div></div>
                  </Card>
                ))}

          {compared.length > 1 && (
            <Card className="overflow-x-auto" id="compare"><h2 className="px-5 pt-5 text-lg font-semibold">Side by side</h2>
              <table className="nums mt-3 w-full min-w-[560px] text-left text-[15px]"><thead><tr className="border-y border-line"><td className="px-5 py-3" />{compared.map((s) => <th key={s.id} className="px-4 py-3 font-semibold">{s.title}</th>)}</tr></thead>
                <tbody>{([["Score", (s) => s.match!.score.toFixed(1)], ["Total for your time", (s) => rupees(s.match!.total_price)], ["Hourly price", (s) => rupees(s.price_hourly)], ["Straight-line distance", (s) => km(s.distance_km)], ["Type", (s) => `${PARKING_TYPES[s.parking_type]}, ${s.is_covered ? "covered" : "open air"}`], ["Security", (s) => s.security_features.map((f) => SECURITY[f]).join(", ") || "None listed"], ["Rating", (s) => (s.rating_count ? `${s.rating_avg!.toFixed(1)} (${s.rating_count})` : "No reviews")], ["Confirmation", (s) => (s.manual_approval ? "Owner approves" : "At once")]] as [string, (s: Result) => string][]).map(([label, get]) => <tr key={label} className="border-b border-line last:border-0"><th className="px-5 py-3 font-normal text-soft">{label}</th>{compared.map((s) => <td key={s.id} className="px-4 py-3">{get(s)}</td>)}</tr>)}</tbody></table></Card>
          )}
          {left.length > 0 && <Card className="p-5"><h2 className="font-semibold">Left out of the ranking</h2><ul className="mt-2 space-y-1 text-[15px] text-soft">{left.map(([reason, n]) => <li key={reason}><span className="nums font-medium text-ink">{n}</span> {reason.charAt(0).toLowerCase() + reason.slice(1)}</li>)}</ul></Card>}
        </div>
      </div>
    </>
  );
}
