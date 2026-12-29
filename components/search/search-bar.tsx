"use client";
import { Field, Input, Select, TimeSelect } from "@/components/ui/form";
import { VEHICLES, type Vehicle } from "@/lib/constants";
import { addDays, todayIst } from "@/lib/time";
import { cn } from "@/lib/format";
import { PlaceInput } from "./place-input";
import type { Query } from "./use-search";

export function SearchBar({ query, onChange, className, children }: { query: Query; onChange: (p: Partial<Query>) => void; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("grid grid-cols-2 items-end gap-3 md:grid-cols-[minmax(0,1.7fr)_repeat(4,minmax(0,1fr))_auto]", className)}>
      <Field label="Destination" className="col-span-2 md:col-span-1"><PlaceInput value={query.place} onChange={onChange} /></Field>
      <Field label="Date"><Input type="date" value={query.date} min={todayIst()} max={addDays(todayIst(), 90)} onChange={(e) => e.target.value && onChange({ date: e.target.value })} /></Field>
      <Field label="Vehicle"><Select value={query.vehicle} onChange={(e) => onChange({ vehicle: e.target.value as Vehicle })}>{Object.entries(VEHICLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <Field label="From"><TimeSelect value={query.start} to="23:30" onChange={(e) => onChange({ start: e.target.value })} /></Field>
      <Field label="To"><TimeSelect value={query.end} from="00:30" onChange={(e) => onChange({ end: e.target.value })} /></Field>
      {children}
    </div>
  );
}
