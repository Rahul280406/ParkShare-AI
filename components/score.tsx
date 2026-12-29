import type { Scored, Weights } from "@/lib/types";
import { cn } from "@/lib/format";

export const CRITERIA: Record<keyof Weights, { label: string; color: string }> = {
  distance: { label: "Distance", color: "#174d36" }, price: { label: "Price", color: "#239b70" },
  availability: { label: "Time fit", color: "#8cc152" }, quality: { label: "Quality", color: "#c08a3e" },
};
export function ScoreBadge({ score, className }: { score: number; className?: string }) {
  return (
    <span className={cn("nums inline-flex items-baseline gap-1 rounded-lg bg-lime px-2 py-1 text-forest-dark", className)} title="Recommendation score out of 100">
      <span className="text-[15px] leading-none font-semibold">{Math.round(score)}</span><span className="text-xs leading-none">match</span>
    </span>
  );
}
/** How the four weighted parts add up to the score. */
export function ScoreBreakdown({ scored, weights }: { scored: Scored; weights: Weights }) {
  return (
    <dl className="space-y-2.5">
      {(Object.keys(CRITERIA) as (keyof Weights)[]).map((k) => (
        <div key={k} className="grid grid-cols-[72px_1fr_auto] items-center gap-3 text-sm">
          <dt>{CRITERIA[k].label}</dt>
          <dd className="h-2 overflow-hidden rounded-full bg-[#e9ede9]"><div className="h-full rounded-full" style={{ width: `${scored.components[k]}%`, background: CRITERIA[k].color }} /></dd>
          <dd className="nums w-34 text-right text-soft">{scored.components[k].toFixed(0)} × {Math.round(weights[k] * 100)}% = <span className="font-medium text-ink">{scored.contributions[k].toFixed(1)}</span></dd>
        </div>
      ))}
    </dl>
  );
}
