export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const formats = new Map<string, Intl.DateTimeFormat>();
function format(tz: string, key: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const id = `${tz}|${key}`;
  let f = formats.get(id);
  if (!f) formats.set(id, (f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...options })));
  return f;
}

export interface LocalParts { day: string; hour: number; minute: number; weekday: number }

/** How far the owner's clock is from UTC at an instant. */
function exactOffset(ms: number, tz: string): number {
  const minute = Math.floor(ms / MINUTE) * MINUTE;
  const parts: Record<string, number> = {};
  const f = format(tz, 'parts', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (const p of f.formatToParts(minute)) parts[p.type] = Number(p.value);
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!) - minute;
}
let zone = '';
const offsets = new Map<number, number | null>();
/** The same, remembered for each day. Only the days when clocks change need a closer look. */
function offset(ms: number, tz: string): number {
  if (tz !== zone) { offsets.clear(); zone = tz; }
  const day = Math.floor(ms / DAY);
  let known = offsets.get(day);
  if (known === undefined) {
    const start = exactOffset(day * DAY, tz);
    known = start === exactOffset((day + 1) * DAY - MINUTE, tz) ? start : null;
    offsets.set(day, known);
  }
  return known ?? exactOffset(ms, tz);
}

const dayNames = new Map<number, string>();
/** The calendar day at an instant, as 2026-12-24. Widgets have little memory, so each day's name is made once. */
export function dayAt(ms: number, tz: string): string {
  const n = Math.floor((ms + offset(ms, tz)) / DAY);
  let name = dayNames.get(n);
  if (!name) dayNames.set(n, (name = new Date(n * DAY).toISOString().slice(0, 10)));
  return name;
}

/** The calendar day and clock time at an instant, in the owner's time zone. */
export function local(ms: number, tz: string): LocalParts {
  const d = new Date(ms + offset(ms, tz));
  return { day: dayAt(ms, tz), hour: d.getUTCHours(), minute: d.getUTCMinutes(), weekday: d.getUTCDay() };
}

/** The instant of a local day and clock time. */
export function at(day: string, clock: string, tz: string): number {
  const wanted = Date.parse(`${day}T${clock.padStart(5, '0')}:00Z`);
  return wanted - offset(wanted - offset(wanted, tz), tz);
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}

/** "4 pm", "4:30 pm" */
export function clock(ms: number, tz: string): string {
  const { hour, minute } = local(ms, tz);
  const h = hour % 12 || 12;
  return `${h}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour < 12 ? 'am' : 'pm'}`;
}

const utc = (day: string, options: Intl.DateTimeFormatOptions) =>
  format('UTC', JSON.stringify(options), options).format(Date.parse(`${day}T12:00:00Z`));
export const weekdayName = (day: string) => utc(day, { weekday: 'long' });
export const monthName = (day: string) => utc(day, { month: 'long' });
/** "5 Jan" */
export const shortDay = (day: string) => `${Number(day.slice(8))} ${utc(day, { month: 'short' }).slice(0, 3)}`;

/** "today", "tomorrow", "Monday", "5 Jan" */
export function when(day: string, today: string): string {
  const n = daysBetween(today, day);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n > 1 && n < 7) return `on ${weekdayName(day)}`;
  return `on ${shortDay(day)}`;
}

/** "45 minutes", "2 hours", "3.5 hours" */
export function span(ms: number): string {
  const minutes = Math.round(ms / MINUTE);
  if (minutes < 90) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 30) / 2;
  return `${hours} hours`;
}
/** "5 h 20 min" */
export function hoursMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' ');
}
export function monday(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}
