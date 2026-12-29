"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { Field, Input, Select, TimeSelect } from "@/components/ui/form";
import { DayRuler, spanOf } from "@/components/day-ruler";
import { api } from "@/lib/client";
import { VEHICLES, WEEKDAYS, type Vehicle } from "@/lib/constants";
import { bookingPrice, rupees } from "@/lib/format";
import { addDays, clock12, duration, minutesInDay, minutesOf, toInstant, todayIst, weekdayOf } from "@/lib/time";
import type { Availability, Role } from "@/lib/types";

/** Pick a time, see what is free that day and what it costs, then go to checkout. */
export function BookingPanel({ space, availability, slot, role }: {
  space: { id: string; price_hourly: number; price_daily: number; vehicle_types: Vehicle[]; manual_approval: boolean; active: boolean };
  availability: Availability[]; slot: { date: string; start: string; end: string; vehicle: Vehicle }; role: Role | null;
}) {
  const router = useRouter();
  const [date, setDate] = useState(slot.date);
  const [start, setStart] = useState(slot.start);
  const [end, setEnd] = useState(slot.end);
  const [vehicle, setVehicle] = useState<Vehicle>(space.vehicle_types.includes(slot.vehicle) ? slot.vehicle : space.vehicle_types[0]);
  const [loaded, setLoaded] = useState<{ date: string; busy: { start: number; end: number }[] } | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    const c = new AbortController();
    api<{ busy: { start_at: string; end_at: string }[] }>(`/api/spaces/${space.id}/availability?date=${date}`, { signal: c.signal })
      .then((r) => setLoaded({ date, busy: r.busy.map((b) => ({ start: minutesInDay(b.start_at, date), end: minutesInDay(b.end_at, date) })) }))
      .catch(() => { if (!c.signal.aborted) setLoaded({ date, busy: [] }); });
    return () => c.abort();
  }, [date, space.id]);

  const busy = useMemo(() => (loaded?.date === date ? loaded.busy : []), [loaded, date]);
  const day = availability.find((a) => a.weekday === weekdayOf(date));
  const wanted = spanOf(start, end);
  const hours = (wanted.end - wanted.start) / 60;
  const total = hours > 0 ? bookingPrice(space.price_hourly, space.price_daily, hours) : 0;
  const problem =
    !space.active ? "This space is not taking bookings right now."
      : hours <= 0 ? "The end time must be after the start time."
        : new Date(toInstant(date, start)).getTime() <= now ? "Choose a start time in the future."
          : !day ? `Closed on ${WEEKDAYS[weekdayOf(date)]}s. Choose another day.`
            : wanted.start < minutesOf(day.start_time) || wanted.end > minutesOf(day.end_time) ? `Open ${clock12(day.start_time)} to ${clock12(day.end_time)} that day.`
              : busy.some((b) => wanted.start < b.end && wanted.end > b.start) ? "Part of this time is already booked (hatched above)." : "";
  const href = `/book/${space.id}?${new URLSearchParams({ date, start, end, vehicle })}`;

  return (
    <Card className="p-5 sm:p-6">
      <p className="nums"><span className="text-3xl font-semibold tracking-tight">{rupees(space.price_hourly)}</span><span className="text-soft"> / hour</span></p>
      <p className="nums text-sm text-soft">Never more than {rupees(space.price_daily)} for a day</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Field label="Date" className="col-span-2"><Input type="date" min={todayIst()} max={addDays(todayIst(), 90)} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
        <Field label="From"><TimeSelect to="23:30" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="To"><TimeSelect from="00:30" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        <Field label="Vehicle" className="col-span-2"><Select value={vehicle} onChange={(e) => setVehicle(e.target.value as Vehicle)}>{space.vehicle_types.map((v) => <option key={v} value={v}>{VEHICLES[v]}</option>)}</Select></Field>
      </div>
      <DayRuler className="mt-5" open={day ? spanOf(day.start_time, day.end_time) : null} busy={busy} wanted={hours > 0 ? wanted : null} />
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-soft"><Key className="bg-[#a9d6c1]" label="Open" /><Key className="hatch bg-[#cfd6d1]" label="Booked" /><Key className="border-2 border-forest bg-lime" label="Your time" /></div>
      <div aria-live="polite" className="mt-4 border-t border-line pt-4">
        {problem ? <p className="text-[15px] text-danger">{problem}</p> : (
          <p className="nums flex items-baseline justify-between"><span className="text-[15px] text-soft">{duration(hours)}</span><span className="text-xl font-semibold">{rupees(total)}</span></p>
        )}
      </div>
      {role === "owner" || role === "admin"
        ? <p className="mt-4 rounded-lg bg-mint px-3.5 py-3 text-sm">Bookings are made from a driver account.</p>
        : <Button className="mt-4 w-full" size="lg" disabled={Boolean(problem) || loaded?.date !== date} onClick={() => router.push(role ? href : `/login?next=${encodeURIComponent(href)}`)}>{role ? "Continue to booking" : "Log in to book"}</Button>}
      <p className="mt-3 flex items-start gap-2 text-sm text-soft">{space.manual_approval ? <><CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />The owner approves each request.</> : <><Zap className="mt-0.5 size-4 shrink-0" aria-hidden />Confirmed at once.</>}</p>
      {!role && <p className="mt-2 text-sm text-soft">No account? <Link className="font-medium text-forest hover:underline" href={`/register?next=${encodeURIComponent(href)}`}>Create one</Link></p>}
    </Card>
  );
}
const Key = ({ className, label }: { className: string; label: string }) => <span className="inline-flex items-center gap-1.5"><span className={`h-3 w-4 rounded-[3px] ${className}`} aria-hidden />{label}</span>;
