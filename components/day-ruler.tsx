import { cn } from "@/lib/format";
import { clock12, minutesOf, timeOf } from "@/lib/time";

/**
 * One day drawn as a parking bay: open hours are green, booked time is hatched
 * and the time you want is lime. The same picture is used on cards, booking and
 * the owner's schedule, so availability always reads the same way.
 */
export interface Span { start: number; end: number } // minutes after midnight
export function DayRuler({ open, busy = [], wanted, className, labels = true, compact }: {
  open: Span | null; busy?: Span[]; wanted?: Span | null; className?: string; labels?: boolean; compact?: boolean;
}) {
  const pos = (s: Span) => ({ left: `${(Math.max(0, s.start) / 1440) * 100}%`, width: `${((Math.min(1440, s.end) - Math.max(0, s.start)) / 1440) * 100}%` });
  const text = [
    open ? `Open ${clock12(timeOf(open.start))} to ${clock12(timeOf(open.end))}` : "Closed this day",
    busy.length ? `${busy.length} booked period${busy.length > 1 ? "s" : ""}` : "",
    wanted ? `Your time ${clock12(timeOf(wanted.start))} to ${clock12(timeOf(wanted.end))}` : "",
  ].filter(Boolean).join(". ");
  return (
    <div className={className}>
      <div role="img" aria-label={text} className={cn("relative overflow-hidden rounded-md bg-[#e9ede9]", compact ? "h-3" : "h-6")}>
        {open && <div className="absolute inset-y-0 bg-[#a9d6c1]" style={pos(open)} />}
        {busy.map((b, i) => <div key={i} className="hatch absolute inset-y-0 bg-[#cfd6d1]" style={pos(b)} />)}
        {wanted && <div className="absolute inset-y-0 rounded-sm border-2 border-forest bg-lime" style={pos(wanted)} />}
        {!compact && [6, 12, 18].map((h) => <div key={h} className="absolute inset-y-0 w-px bg-white/70" style={{ left: `${(h / 24) * 100}%` }} />)}
      </div>
      {labels && <div className="nums mt-1 flex justify-between text-xs text-soft" aria-hidden><span>12 AM</span><span>6 AM</span><span>Noon</span><span>6 PM</span><span>12 AM</span></div>}
    </div>
  );
}
export const spanOf = (start: string, end: string): Span => ({ start: minutesOf(start), end: minutesOf(end) });
