// All parking times are Indian Standard Time (UTC+5:30, no daylight saving).
const OFFSET_MS = 5.5 * 3600 * 1000;
export const TIME_ZONE = "Asia/Kolkata";

/** "2026-01-05" + "09:30" -> ISO timestamp. "24:00" means midnight at the day's end. */
export const toInstant = (date: string, time: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + minutesOf(time) * 60000 - OFFSET_MS).toISOString();

export const minutesOf = (time: string) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };
export const timeOf = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

const ist = (iso: string | number) => new Date(new Date(iso).getTime() + OFFSET_MS);
export const dateOf = (iso: string | number) => ist(iso).toISOString().slice(0, 10);
export const clockOf = (iso: string | number) => ist(iso).toISOString().slice(11, 16);
export const todayIst = () => dateOf(Date.now());
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
export const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Minutes after midnight on `date`; can be 1440 for the end of that day. */
export const minutesInDay = (iso: string, date: string) =>
  Math.round((new Date(iso).getTime() - new Date(toInstant(date, "00:00")).getTime()) / 60000);

/** A sensible first search: the next weekday-independent slot starting in at least 1 hour. */
export function defaultSlot(): { date: string; start: string; end: string } {
  const now = clockOf(Date.now());
  const today = todayIst();
  const next = Math.ceil((minutesOf(now) + 60) / 60) * 60;
  if (next > 16 * 60) return { date: addDays(today, 1), start: "10:00", end: "13:00" };
  const start = Math.max(next, 9 * 60);
  return { date: today, start: timeOf(start), end: timeOf(start + 180) };
}

/** Every half hour from 00:00 to 24:00. */
export const TIME_OPTIONS = Array.from({ length: 49 }, (_, i) => timeOf(i * 30));

export function clock12(time: string) {
  const m = minutesOf(time);
  const h = Math.floor(m / 60) % 24;
  if (m === 1440) return "Midnight";
  return `${h % 12 || 12}${m % 60 ? ":" + String(m % 60).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`;
}
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, ...o });
const dayFmt = fmt({ weekday: "short", day: "numeric", month: "short" });
const longFmt = fmt({ day: "numeric", month: "short", year: "numeric" });
export const formatDay = (iso: string) => dayFmt.format(new Date(iso));
export const formatDate = (iso: string) => longFmt.format(new Date(iso));
export const formatTime = (iso: string) => clock12(clockOf(iso));
export const formatRange = (a: string, b: string) => `${formatTime(a)} to ${dateOf(a) !== dateOf(b) ? "midnight" : formatTime(b)}`;
export const hoursBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 3600000;
export function duration(hours: number) {
  const h = Math.floor(hours), m = Math.round((hours - h) * 60);
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ") || "0 min";
}
export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return formatDate(iso);
}
