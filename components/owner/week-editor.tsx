"use client";
import { DayRuler, spanOf } from "@/components/day-ruler";
import { Button } from "@/components/ui/button";
import { TimeSelect } from "@/components/ui/form";
import { WEEKDAYS } from "@/lib/constants";
import { minutesOf } from "@/lib/time";
import type { Availability } from "@/lib/types";

/** Weekly opening hours: one window per day. */
export function WeekEditor({ value, onChange }: { value: Availability[]; onChange: (v: Availability[]) => void }) {
  const get = (d: number) => value.find((a) => a.weekday === d);
  const set = (d: number, next: Partial<Availability> | null) => {
    const rest = value.filter((a) => a.weekday !== d);
    onChange(next ? [...rest, { weekday: d, start_time: "09:00", end_time: "18:00", ...get(d), ...next }].sort((a, b) => a.weekday - b.weekday) : rest);
  };
  const preset = (days: number[], start_time: string, end_time: string) => onChange(days.map((weekday) => ({ weekday, start_time, end_time })));
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => preset([1, 2, 3, 4, 5], "09:00", "18:00")}>Weekdays 9 to 6</Button>
        <Button variant="outline" size="sm" onClick={() => preset([0, 6], "08:00", "22:00")}>Weekends</Button>
        <Button variant="outline" size="sm" onClick={() => preset([0, 1, 2, 3, 4, 5, 6], "00:00", "24:00")}>Always open</Button>
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => {
          const a = get(d), bad = a && minutesOf(a.end_time) <= minutesOf(a.start_time);
          return (
            <li key={d} className="grid items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[130px_1fr_260px]">
              <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={Boolean(a)} onChange={(e) => set(d, e.target.checked ? {} : null)} className="size-4.5 accent-forest" />{WEEKDAYS[d]}</label>
              <DayRuler compact labels={false} open={a && !bad ? spanOf(a.start_time, a.end_time) : null} className="max-sm:order-last" />
              {a ? <div><div className="flex items-center gap-2 [&>span]:flex-1"><TimeSelect aria-label={`${WEEKDAYS[d]} opens`} to="23:30" className="h-9 text-sm" value={a.start_time} onChange={(e) => set(d, { start_time: e.target.value })} /><i className="text-sm text-soft not-italic">to</i><TimeSelect aria-label={`${WEEKDAYS[d]} closes`} from="00:30" className="h-9 text-sm" value={a.end_time} onChange={(e) => set(d, { end_time: e.target.value })} /></div>{bad && <p className="mt-1 text-sm text-danger">Closing time must be after opening time.</p>}</div> : <span className="text-sm text-soft">Closed</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
