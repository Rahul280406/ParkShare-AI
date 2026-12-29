"use client";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Chips, Field, Input, Switch } from "@/components/ui/form";
import { AMENITIES, SECURITY } from "@/lib/constants";
import type { Query } from "./use-search";

export function Filters({ query, onChange }: { query: Query; onChange: (p: Partial<Query>) => void }) {
  const count = Number(query.covered) + query.security.length + query.amenities.length + Number(query.maxPrice != null) + Number(query.maxDistance !== 5);
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline"><SlidersHorizontal className="size-4" aria-hidden />Filters{count > 0 && <span className="nums rounded-md bg-lime px-1.5 text-sm">{count}</span>}</Button></DialogTrigger>
      <DialogContent title="Filters">
        <div className="space-y-6">
          <div>
            <label htmlFor="distance" className="flex justify-between text-sm font-medium"><span>Maximum distance (straight line)</span><span className="nums">{query.maxDistance} km</span></label>
            <input id="distance" type="range" min={1} max={15} step={0.5} value={query.maxDistance} onChange={(e) => onChange({ maxDistance: Number(e.target.value) })} className="mt-3 w-full accent-forest" />
          </div>
          <Field label="Maximum price per hour (₹)" optional>
            <Input type="number" inputMode="numeric" min={1} max={5000} placeholder="No limit" value={query.maxPrice ?? ""} onChange={(e) => { const n = Number(e.target.value); onChange({ maxPrice: n >= 1 && n <= 5000 ? n : undefined }); }} />
          </Field>
          <Switch label="Covered parking only" checked={query.covered} onChange={(covered) => onChange({ covered })} />
          <Chips label="Security" options={SECURITY} value={query.security} onChange={(security) => onChange({ security })} />
          <Chips label="Facilities" options={AMENITIES} value={query.amenities} onChange={(amenities) => onChange({ amenities })} />
        </div>
        <div className="mt-7 flex justify-between">
          <Button variant="ghost" onClick={() => onChange({ maxDistance: 5, maxPrice: undefined, covered: false, security: [], amenities: [] })}>Clear all</Button>
          <DialogClose asChild><Button>Show results</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
