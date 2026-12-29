"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { Card } from "@/components/ui/display";
import { Input, Select } from "@/components/ui/form";
import { plural } from "@/lib/format";

export interface AdminRow { id: string; text: string; group: string; cells: React.ReactNode[] }

/** Searchable table. Each row brings plain text for searching and a group for filtering. */
export function AdminTable({ head, rows, groups, noun, placeholder }: { head: string[]; rows: AdminRow[]; groups: Record<string, string>; noun: string; placeholder: string }) {
  const [term, setTerm] = useState("");
  const [group, setGroup] = useState("");
  const [limit, setLimit] = useState(25);
  const found = rows.filter((r) => (!group || r.group.split(" ").includes(group)) && r.text.toLowerCase().includes(term.trim().toLowerCase()));
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <div className="relative min-w-52 flex-1"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden /><Input type="search" aria-label={placeholder} placeholder={placeholder} className="pl-9" value={term} onChange={(e) => { setTerm(e.target.value); setLimit(25); }} /></div>
        <div className="w-48"><Select aria-label="Filter" value={group} onChange={(e) => { setGroup(e.target.value); setLimit(25); }}><option value="">Show all</option>{Object.entries(groups).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
        <p className="nums text-sm text-soft" aria-live="polite">{plural(found.length, noun)}</p>
      </div>
      <div className="relative overflow-x-auto" role="region" aria-label="Table" tabIndex={0}><table className="nums w-full min-w-[820px] text-left text-[15px]"><thead><tr className="border-b border-line text-sm text-soft">{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-medium">{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
        <tbody>{found.slice(0, limit).map((r) => <tr key={r.id} className="border-b border-line align-top last:border-0 hover:bg-canvas">{r.cells.map((c, i) => <td key={i} className="px-4 py-3.5">{c}</td>)}</tr>)}</tbody></table></div>
      {!found.length && <p className="p-10 text-center text-soft">Nothing matches. Clear the search or the filter.</p>}
      {found.length > limit && <button className="w-full border-t border-line p-3.5 text-sm font-medium text-forest hover:bg-mint" onClick={() => setLimit((l) => l + 50)}>Show more</button>}
    </Card>
  );
}
