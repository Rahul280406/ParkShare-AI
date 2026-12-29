"use client";
import { useState } from "react";
import { cn } from "@/lib/format";

export interface Bar { label: string; value: number; display?: string; hint?: string }

/** Vertical bars for one series. Hover or focus a bar to read it; a table follows for screen readers. */
export function BarChart({ data, label, height = 200, every = 1, showAll }: { data: Bar[]; label: string; height?: number; every?: number; showAll?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.value), 1);
  const peak = data.findIndex((d) => d.value === max && d.value > 0);
  return (
    <figure className="overflow-x-clip">
      <div className="flex items-end gap-[3px] border-b border-[#cfd8d1] sm:gap-1.5" style={{ height }} onMouseLeave={() => setActive(null)} aria-hidden>
        {data.map((d, i) => (
          <div key={d.label} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end" onMouseEnter={() => setActive(i)}>
            {(active === i || (active === null && (showAll || i === peak))) && <span className={cn("nums mb-1 text-xs whitespace-nowrap", active === i ? "rounded-md bg-ink px-2 py-1 text-white" : "text-soft")}>{d.display ?? d.value}{active === i && d.hint ? ` ${d.hint}` : ""}</span>}
            <div className={cn("w-full max-w-11 rounded-t-[4px] transition-colors", active === i ? "bg-forest" : "bg-leaf")} style={{ height: `${(d.value / max) * (height - 34)}px`, minHeight: d.value ? 3 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[3px] sm:gap-1.5" aria-hidden>{data.map((d, i) => <span key={d.label} className="nums flex min-w-0 flex-1 justify-center text-[11px] whitespace-nowrap sm:text-xs text-soft">{i % every === 0 ? d.label : ""}</span>)}</div>
      <table className="sr-only"><caption>{label}</caption><tbody>{data.map((d) => <tr key={d.label}><th scope="row">{d.label}</th><td>{d.display ?? d.value}</td></tr>)}</tbody></table>
    </figure>
  );
}
/** Horizontal bars for names, with the value written beside each bar. */
export function RankBars({ data }: { data: Bar[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return <ul className="space-y-3">{data.map((d) => <li key={d.label} className="text-[15px]"><div className="mb-1 flex justify-between gap-3"><span className="truncate">{d.label}</span><span className="nums shrink-0 text-soft">{d.display ?? d.value}</span></div><div className="h-2.5 rounded-r-[4px] bg-leaf" style={{ width: `${(d.value / max) * 100}%`, minWidth: d.value ? 3 : 0 }} /></li>)}</ul>;
}
