"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { List, Map as MapIcon, RotateCw, SearchX, TriangleAlert } from "lucide-react";
import { ParkingMap } from "@/components/map";
import { SpaceCard } from "@/components/space-card";
import { ScoreBadge } from "@/components/score";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Rating, Skeleton } from "@/components/ui/display";
import { Select } from "@/components/ui/form";
import { cn, km, plural, rupees } from "@/lib/format";
import { Filters } from "./filters";
import { SearchBar } from "./search-bar";
import { detailsHref, useParkingSearch, type Query, type Result } from "./use-search";

const SORTS = {
  match: "Best match", distance: "Nearest first", price: "Lowest price", rating: "Highest rated",
} as const;
type Sort = keyof typeof SORTS;
const compare: Record<Sort, (a: Result, b: Result) => number> = {
  match: (a, b) => (b.match?.score ?? -1) - (a.match?.score ?? -1) || a.distance_km - b.distance_km,
  distance: (a, b) => a.distance_km - b.distance_km,
  price: (a, b) => a.price_hourly - b.price_hourly,
  rating: (a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || b.rating_count - a.rating_count,
};

/** Search with a list and a map that stay in step. `layout="map"` gives the map most of the room. */
export function ParkingFinder({ initial, savedIds = [], canSave = false, layout = "split", inDashboard }: {
  initial: Query; savedIds?: string[]; canSave?: boolean; layout?: "split" | "map"; inDashboard?: boolean;
}) {
  const { query, results, loading, error, update, retry } = useParkingSearch(initial);
  const [sort, setSort] = useState<Sort>("match");
  const [onlyFree, setOnlyFree] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "map">(layout === "map" ? "map" : "list");
  const [moved, setMoved] = useState<{ lat: number; lng: number; km: number } | null>(null);

  const list = useMemo(() => results.filter((r) => !onlyFree || r.match).sort((a, b) => Number(Boolean(b.match)) - Number(Boolean(a.match)) || compare[sort](a, b)), [results, onlyFree, sort]);
  const points = useMemo(() => list.map((r) => ({ id: r.id, lat: r.lat, lng: r.lng, label: rupees(r.price_hourly), title: r.title, off: !r.match })), [list]);
  const destination = useMemo(() => ({ lat: query.lat, lng: query.lng }), [query.lat, query.lng]);
  const active = list.find((r) => r.id === selected);
  const hidden = results.length - results.filter((r) => r.match).length;

  function selectFromMap(id: string | null) {
    setSelected(id);
    if (id) document.getElementById(`space-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  const height = inDashboard ? "lg:h-[calc(100dvh-15.5rem)]" : "lg:h-[calc(100dvh-12.5rem)]";

  return (
    <div>
      <div className={cn("sticky z-30 border-b border-line bg-surface/97 py-3.5", inDashboard ? "top-16 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-card lg:border lg:shadow-card max-lg:static" : "top-16 max-lg:static")}>
        <div className={inDashboard ? "" : "mx-auto max-w-[1500px] px-4 sm:px-6"}>
          <SearchBar query={query} onChange={(p) => { setMoved(null); update(p); }}><div className="max-md:col-span-2 [&>button]:max-md:w-full"><Filters query={query} onChange={update} /></div></SearchBar>
        </div>
      </div>

      <div className={cn("grid gap-5 pt-4", inDashboard ? "" : "mx-auto max-w-[1500px] px-4 pb-6 sm:px-6", layout === "map" ? "lg:grid-cols-[360px_1fr]" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,620px)_1fr]")}>
        <section aria-label="Results" className={cn("flex min-w-0 flex-col", height, view === "map" && "max-lg:hidden")}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p aria-live="polite" className="text-[15px]">{loading ? "Looking for parking…" : <><span className="font-semibold">{plural(results.length - hidden, "space")}</span> free near {query.place}</>}</p>
            <Select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 w-40 text-sm">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </div>
          <div className="-m-1 flex-1 space-y-3 p-1 lg:overflow-y-auto lg:pr-2">
            {error ? (
              <Card className="flex flex-col items-start gap-3 p-5"><p className="flex gap-2 text-[15px]"><TriangleAlert className="mt-0.5 size-4.5 shrink-0 text-warn" aria-hidden />{error}</p><Button variant="outline" size="sm" onClick={retry}><RotateCw className="size-4" />Try again</Button></Card>
            ) : loading && !results.length ? [1, 2, 3].map((i) => (
              <Card key={i} className="grid grid-cols-[112px_1fr] overflow-hidden sm:grid-cols-[168px_1fr]"><Skeleton className="h-48 rounded-none" /><div className="space-y-3 p-4"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-full" /></div></Card>
            )) : list.length ? (
              <div className={cn("space-y-3 transition-opacity", loading && "opacity-60")}>
                {list.map((s) => layout === "map"
                  ? <CompactRow key={s.id} s={s} query={query} selected={s.id === selected} onSelect={setSelected} />
                  : <SpaceCard key={s.id} space={s} query={query} selected={s.id === selected} onSelect={setSelected} canSave={canSave} saved={savedIds.includes(s.id)} />)}
              </div>
            ) : (
              <EmptyState icon={SearchX} title="No free parking matches this search">
                {hidden ? `${plural(hidden, "nearby space is", "nearby spaces are")} closed, booked or over your limit at this time.` : "No one shares parking inside this distance yet."} Try another time, a longer distance or fewer filters.
              </EmptyState>
            )}
            {!loading && !error && (hidden > 0 || !onlyFree) && (
              <Button variant="ghost" size="sm" onClick={() => setOnlyFree((v) => !v)} className="text-soft">{onlyFree ? `Also show ${plural(hidden, "unavailable space")}` : "Hide unavailable spaces"}</Button>
            )}
          </div>
        </section>

        <section aria-label="Map" className={cn("relative overflow-hidden rounded-card border border-line max-lg:h-[68dvh]", height, view === "list" && "max-lg:hidden")}>
          <ParkingMap className="size-full" points={points} destination={destination} radiusKm={query.maxDistance} selectedId={selected} onSelect={selectFromMap}
            onMoved={(c, visible) => setMoved({ ...c, km: Math.min(15, Math.max(1, Math.round(visible * 2) / 2)) })}
            popup={active && <MapPopup s={active} query={query} />} />
          {moved && <Button size="sm" className="absolute top-3 left-1/2 z-10 -translate-x-1/2 shadow-float" onClick={() => { update({ place: "Selected map area", lat: moved.lat, lng: moved.lng, maxDistance: moved.km }); setMoved(null); }}>Search this area</Button>}
          <p className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-md bg-surface/92 px-2 py-1 text-xs text-soft">Pins are approximate. Exact address after booking.</p>
        </section>
      </div>

      <div className="fixed bottom-20 left-1/2 z-30 -translate-x-1/2 lg:hidden">
        <Button className="rounded-full shadow-float" onClick={() => setView(view === "list" ? "map" : "list")}>{view === "list" ? <><MapIcon className="size-4" />Map</> : <><List className="size-4" />List</>}</Button>
      </div>
    </div>
  );
}

function MapPopup({ s, query }: { s: Result; query: Query }) {
  return (
    <div className="w-62 p-3.5 text-ink">
      <div className="flex items-start justify-between gap-2"><p className="text-[15px] leading-snug font-semibold">{s.title}</p>{s.match && <ScoreBadge score={s.match.score} />}</div>
      <p className="mt-1 text-sm text-soft">{km(s.distance_km)} straight line, {s.is_covered ? "covered" : "open air"}</p>
      <div className="mt-1"><Rating avg={s.rating_avg} count={s.rating_count} /></div>
      <div className="mt-3 flex items-center justify-between"><span className="nums text-base font-semibold">{rupees(s.price_hourly)}<span className="text-sm font-normal text-soft"> / hour</span></span>
        <Button asChild size="sm"><Link href={detailsHref(s.id, query)}>Details</Link></Button></div>
      {!s.match && <p className="mt-2 text-sm text-danger">{s.excluded}</p>}
    </div>
  );
}
function CompactRow({ s, query, selected, onSelect }: { s: Result; query: Query; selected: boolean; onSelect: (id: string) => void }) {
  return (
    <article id={`space-${s.id}`} className={cn("rounded-xl border bg-surface p-3.5 transition-colors", selected ? "border-forest shadow-float" : "border-line")}>
      <button type="button" onClick={() => onSelect(s.id)} className="block w-full rounded text-left">
        <span className="flex items-start justify-between gap-2"><span className="font-medium">{s.title}</span>{s.match && <ScoreBadge score={s.match.score} />}</span>
        <span className="mt-1 block text-sm text-soft">{s.area}, {km(s.distance_km)}. {s.match ? `${rupees(s.match.total_price)} for your time` : s.excluded}</span>
      </button>
      <Link href={detailsHref(s.id, query)} className="mt-1.5 inline-block rounded text-sm font-medium text-forest hover:underline">View details</Link>
    </article>
  );
}
