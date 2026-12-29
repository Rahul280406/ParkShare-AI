"use client";
import { useEffect, useId, useRef, useState } from "react";
import { LoaderCircle, LocateFixed, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/form";
import { api, messageOf } from "@/lib/client";
import { cn } from "@/lib/format";
import { PLACES, type Place } from "@/lib/places";

type Option = { kind: "place"; place: Place } | { kind: "lookup" } | { kind: "locate" };

/** Destination box: known places at once, any address through OpenStreetMap, or your position. */
export function PlaceInput({ value, onChange, id, className, allowLocate = true, ...aria }: {
  value: string; onChange: (p: { place: string; lat: number; lng: number }) => void; id?: string; className?: string; allowLocate?: boolean;
  "aria-invalid"?: boolean; "aria-describedby"?: string;
}) {
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [found, setFound] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  if (value !== shown) { setShown(value); setText(value); } // the destination changed elsewhere, e.g. on the map

  useEffect(() => {
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(false); setText(shown); } };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [shown]);

  const term = text === shown ? "" : text.trim().toLowerCase();
  const known = PLACES.filter((p) => !term || `${p.name} ${p.detail}`.toLowerCase().includes(term)).slice(0, 6);
  const options: Option[] = [
    ...(allowLocate && !term ? [{ kind: "locate" } as const] : []),
    ...(found ?? known).map((place) => ({ kind: "place", place }) as const),
    ...(term.length >= 3 && !found ? [{ kind: "lookup" } as const] : []),
  ];

  async function choose(o: Option | undefined) {
    if (!o || busy) return;
    if (o.kind === "place") { finish(o.place.name, o.place.lat, o.place.lng); return; }
    setBusy(true);
    if (o.kind === "lookup") {
      try {
        const { places } = await api<{ places: Place[] }>(`/api/geocode?q=${encodeURIComponent(text.trim())}`);
        setFound(places); setActive(0);
        if (!places.length) toast.info("No address found. Try a nearby landmark, or tap the map.");
      } catch (e) { toast.error(messageOf(e)); }
      setBusy(false);
      return;
    }
    if (!("geolocation" in navigator)) { setBusy(false); toast.error("This browser cannot share a location. Choose a place instead."); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setBusy(false); finish("My location", coords.latitude, coords.longitude); },
      (e) => { setBusy(false); toast.error(e.code === e.PERMISSION_DENIED ? "Location access is off. Choose a place from the list or tap the map." : "Your location could not be found. Choose a place instead."); },
      { timeout: 8000, maximumAge: 60000 });
  }
  function finish(place: string, lat: number, lng: number) { setText(place); setShown(place); setOpen(false); setFound(null); onChange({ place, lat, lng }); }

  return (
    <div ref={root} className={cn("relative", className)}>
      <MapPin className="pointer-events-none absolute top-1/2 left-3.5 z-1 size-4 -translate-y-1/2 text-leaf" aria-hidden />
      <Input id={id} {...aria} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off" className="pl-9.5"
        aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
        placeholder="Where are you going?" value={text}
        onFocus={(e) => { setOpen(true); setActive(0); e.target.select(); }}
        onChange={(e) => { setText(e.target.value); setFound(null); setOpen(true); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + options.length) % Math.max(1, options.length)); }
          else if (e.key === "Enter" && open) { e.preventDefault(); choose(options[active]); }
          else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); setText(shown); }
        }} />
      {open && (
        <ul id={listId} role="listbox" aria-label="Places" className="absolute top-full right-0 left-0 z-40 mt-1.5 max-h-80 min-w-68 overflow-auto rounded-xl border border-line bg-surface p-1.5 shadow-float">
          {options.length === 0 && <li className="px-3 py-2.5 text-sm text-soft">Keep typing, at least 3 letters.</li>}
          {options.map((o, i) => (
            <li key={o.kind === "place" ? `${o.place.name}${o.place.lat}` : o.kind} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm", i === active && "bg-mint")}
              onPointerEnter={() => setActive(i)} onClick={() => choose(o)}>
              {o.kind === "locate" ? <>{busy ? <LoaderCircle className="size-4 animate-spin text-leaf" /> : <LocateFixed className="size-4 text-leaf" />}<span className="font-medium">Use my current location</span></>
                : o.kind === "lookup" ? <>{busy ? <LoaderCircle className="size-4 animate-spin text-leaf" /> : <Search className="size-4 text-leaf" />}<span>Search addresses for <span className="font-medium">{text.trim()}</span></span></>
                  : <><MapPin className="size-4 shrink-0 text-muted" /><span className="min-w-0"><span className="block truncate font-medium">{o.place.name}</span><span className="block truncate text-soft">{o.place.detail}</span></span></>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
