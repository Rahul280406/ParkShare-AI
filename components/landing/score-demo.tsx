"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import config from "@/recommender/config.json";
import { CRITERIA } from "@/components/score";
import { Chips } from "@/components/ui/form";
import { PREFERENCES, type Preference } from "@/lib/constants";
import type { Weights } from "@/lib/types";

const OPTIONS: { name: string; note: string; scores: Weights }[] = [
  { name: "Space A", note: "300 m away, ₹70 an hour", scores: { distance: 94, price: 42, availability: 80, quality: 55 } },
  { name: "Space B", note: "1.4 km away, ₹20 an hour", scores: { distance: 72, price: 83, availability: 100, quality: 30 } },
  { name: "Space C", note: "900 m away, guard and CCTV", scores: { distance: 82, price: 58, availability: 90, quality: 96 } },
];

/** Uses the real weights from recommender/config.json on three example spaces. */
export function ScoreDemo() {
  const [pref, setPref] = useState<Preference>("best");
  const w = config.profiles[pref];
  const parts = Object.keys(CRITERIA) as (keyof Weights)[];
  const rows = OPTIONS.map((o) => ({ ...o, total: parts.reduce((s, k) => s + w[k] * o.scores[k], 0) })).sort((a, b) => b.total - a.total);
  return (
    <div className="rounded-2xl bg-surface p-5 text-ink shadow-float sm:p-7">
      <Chips single label="What matters most to you?" options={{ best: PREFERENCES.best.label, nearest: PREFERENCES.nearest.label, price: PREFERENCES.price.label, security: PREFERENCES.security.label }} value={[pref]} onChange={([v]) => setPref(v)} />
      <ul className="mt-6 space-y-5">
        {rows.map((r, i) => (
          <motion.li key={r.name} layout transition={{ type: "spring", stiffness: 350, damping: 34 }}>
            <div className="flex items-baseline justify-between gap-3"><p><span className="font-semibold">{r.name}</span> <span className="text-sm text-soft">{r.note}</span></p><p className="nums text-lg font-semibold">{r.total.toFixed(0)}{i === 0 && <span className="ml-2 rounded-md bg-lime px-1.5 py-0.5 text-sm font-medium">Top pick</span>}</p></div>
            <div className="mt-1.5 flex h-3.5 gap-0.5" role="img" aria-label={parts.map((k) => `${CRITERIA[k].label} adds ${(w[k] * r.scores[k]).toFixed(0)}`).join(", ")}>
              {parts.map((k) => <motion.div key={k} className="h-full rounded-[3px]" style={{ background: CRITERIA[k].color }} animate={{ width: `${w[k] * r.scores[k]}%` }} initial={false} />)}
            </div>
          </motion.li>
        ))}
      </ul>
      <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-sm">
        {parts.map((k) => <li key={k} className="flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: CRITERIA[k].color }} aria-hidden />{CRITERIA[k].label} <span className="nums text-soft">{Math.round(w[k] * 100)}%</span></li>)}
      </ul>
    </div>
  );
}
