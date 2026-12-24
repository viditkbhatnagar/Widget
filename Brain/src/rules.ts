import { inr, list, percent, plural } from './money.ts';
import { clock, daysBetween, HOUR, hoursMinutes, local, MINUTE, shortDay, span, weekdayName, when } from './time.ts';

export type Area = 'work' | 'messages' | 'expenses' | 'food' | 'health' | 'investments';
/** What a line draws on. The app shows an icon for each. */
export type Root = 'sleep' | 'calendar' | 'work' | 'messages' | 'bills' | 'expenses' | 'food' | 'steps' | 'investments' | 'weather' | 'trips' | 'birthdays' | 'tasks';

export interface Call { title: string; start: number; end: number; calendar: string; people: string[] }
export interface Coming { id: string; kind: 'card_bill' | 'bill' | 'autopay' | 'sip'; title: string; amount: number; dueOn: string }
export interface Waiting { who: string; app: string; address: string | null; at: number; asks: boolean }

/** Everything known about now, worked out once and then read by every rule. */
export interface Day {
  now: number; tz: string; today: string; hour: number;
  hours: { start: number; end: number };
  sleepTarget: number;
  calls: Call[];
  work: { name: string; noun: string; overdue: number; dueToday: number; open: number }[];
  waiting: Waiting[];
  tasks: { title: string }[];
  birthdays: { name: string; day: string }[];
  trips: { title: string; day: string; start: number | null }[];
  sleep: number | null; steps: number | null; usualSteps: number | null;
  week: number; usualByNow: number | null; top: { name: string; amount: number } | null;
  orders: number;
  /** Food paid for lately with no meal logged since. */
  unlogged: { merchant: string; at: number } | null;
  doubles: { merchant: string; amount: number; apart: number }[];
  coming: Coming[];
  investments: { percent: number | null; day: string } | null;
  air: { aqi: number | null; rainFrom: number | null; feels: number | null } | null;
  quiet: { name: string; since: number }[];
}

export interface Signal { id: string; weight: number; text: string; roots: Root[]; area: Area }
export interface Gap { start: number; end: number }

/** Free stretches left in today's working hours. */
export function gaps(day: Day): Gap[] {
  const from = Math.max(day.now, day.hours.start);
  const free: Gap[] = [];
  let cursor = from;
  for (const call of day.calls.filter((c) => c.end > from && c.start < day.hours.end)) {
    if (call.start > cursor) free.push({ start: cursor, end: call.start });
    cursor = Math.max(cursor, call.end);
  }
  if (day.hours.end > cursor) free.push({ start: cursor, end: day.hours.end });
  return free;
}
export const longestGap = (day: Day): Gap | null => gaps(day).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0] ?? null;

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const word = (n: number) => NUMBERS[n] ?? String(n);
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const onDay = (ms: number, day: string, tz: string) => local(ms, tz).day === day;
const isNow = (g: Gap, day: Day) => g.start <= day.now + 5 * MINUTE;
type Rule = (day: Day) => Signal | null;

const doubleCharge: Rule = (day) => {
  const d = day.doubles[0];
  return d ? { id: 'double-charge', weight: 88, roots: ['expenses'], area: 'expenses', text: `${d.merchant} took ${inr(d.amount)} twice, ${plural(d.apart, 'minute')} apart. Check that it isn’t a mistake.` } : null;
};

const key = (s: string) => s.toLowerCase().replace(/@.*/, '').replace(/[^a-z]+/g, ' ').trim();
function samePerson(w: Waiting, guest: string): boolean {
  if (w.address && w.address.toLowerCase() === guest.toLowerCase()) return true;
  const a = key(w.who).split(' ').filter((x) => x.length > 2);
  const b = key(guest);
  return a.length >= 1 && a.every((x) => b.includes(x)) && (a.length > 1 || a[0]!.length > 4);
}
const replyFirst: Rule = (day) => {
  for (const call of day.calls.filter((c) => c.start > day.now && c.start - day.now < 24 * HOUR)) {
    const w = day.waiting.find((x) => call.people.some((p) => samePerson(x, p)));
    if (w) return { id: 'reply-first', weight: 84, roots: ['messages', 'calendar'], area: 'messages', text: `Reply to ${w.who} on ${w.app} before “${call.title}” ${onDay(call.start, day.today, day.tz) ? '' : 'tomorrow '}at ${clock(call.start, day.tz)}.` };
  }
  return null;
};
const waitingLong: Rule = (day) => {
  const asked = day.waiting.filter((x) => x.asks).sort((a, b) => a.at - b.at);
  const w = asked[0];
  if (!w || day.now - w.at < 3 * HOUR || day.hour < 8 || day.hour >= 22) return null;
  const more = asked.length - 1;
  return { id: 'waiting', weight: 58, roots: ['messages'], area: 'messages', text: `${w.who} is still waiting for a reply on ${w.app}${more ? `, and so ${more === 1 ? 'is one other' : `are ${word(more)} others`}` : ''}.` };
};

const trip: Rule = (day) => {
  const t = day.trips.filter((x) => daysBetween(day.today, x.day) >= 0 && daysBetween(day.today, x.day) <= 2 && (!x.start || x.start > day.now)).sort((a, b) => a.day.localeCompare(b.day))[0];
  if (!t) return null;
  const clash = t.start ? day.calls.find((c) => c.end > t.start! - 2 * HOUR && c.start < t.start! + 2 * HOUR) : undefined;
  return { id: 'trip', weight: clash ? 90 : 78, roots: clash ? ['trips', 'calendar'] : ['trips'], area: 'work',
    text: `${t.title} leaves ${when(t.day, day.today)}${t.start ? ` at ${clock(t.start, day.tz)}` : ''}.${clash ? ` “${clash.title}” at ${clock(clash.start, day.tz)} clashes with it.` : ''}` };
};

const collision: Rule = (day) => {
  const near = day.coming.filter((c) => daysBetween(day.today, c.dueOn) <= 14);
  for (const sip of near.filter((c) => c.kind === 'sip')) {
    const bill = near.filter((c) => c.kind !== 'sip' && Math.abs(daysBetween(c.dueOn, sip.dueOn)) <= 1).sort((a, b) => b.amount - a.amount)[0];
    if (!bill || bill.amount < 100_000) continue;
    const first = bill.dueOn < sip.dueOn ? bill.dueOn : sip.dueOn;
    const sips = near.filter((c) => c.kind === 'sip' && Math.abs(daysBetween(c.dueOn, sip.dueOn)) <= 1);
    return { id: 'collision', weight: daysBetween(day.today, first) <= 3 ? 83 : 62, roots: ['bills', 'investments'], area: 'expenses',
      text: `Your ${bill.title} and ${sips.length > 1 ? `${word(sips.length)} SIPs` : 'SIP'} go out ${bill.dueOn === sip.dueOn ? 'together' : 'a day apart'} ${when(first, day.today)}: ${inr(bill.amount + sips.reduce((s, x) => s + x.amount, 0))} in all.` };
  }
  return null;
};
const billSoon: Rule = (day) => {
  const due = day.coming.filter((c) => c.kind !== 'sip' && daysBetween(day.today, c.dueOn) <= (c.kind === 'autopay' ? 1 : 3))[0];
  if (!due) return null;
  return { id: 'bill-soon', weight: due.kind === 'autopay' ? 56 : daysBetween(day.today, due.dueOn) <= 1 ? 82 : 70, roots: ['bills'], area: 'expenses',
    text: due.kind === 'autopay' ? `${due.title} takes ${inr(due.amount)} ${when(due.dueOn, day.today)}.` : `Your ${due.title} of ${inr(due.amount)} is due ${when(due.dueOn, day.today)}.` };
};

const shortNight: Rule = (day) => {
  if (day.sleep === null || day.sleep > day.sleepTarget - 75 || day.hour >= 15) return null;
  const ahead = day.calls.filter((c) => onDay(c.start, day.today, day.tz) && c.end > day.now);
  if (ahead.length < 3 && ahead.reduce((s, c) => s + c.end - Math.max(c.start, day.now), 0) < 2 * HOUR) return null;
  const gap = longestGap(day);
  const plan = gap && gap.end - gap.start >= 45 * MINUTE ? ` Keep the hard work for ${isNow(gap, day) ? 'now' : clock(gap.start, day.tz)}, when you have ${span(gap.end - gap.start)} free.` : ' There’s no long gap today, so move one if you can.';
  return { id: 'short-night', weight: 80, roots: ['sleep', 'calendar'], area: 'health', text: `You slept ${hoursMinutes(day.sleep)} and have ${word(ahead.length)} calls ahead.${plan}` };
};

const overdueWork: Rule = (day) => {
  const late = day.work.filter((w) => w.overdue > 0);
  const n = late.reduce((s, w) => s + w.overdue, 0);
  const gap = longestGap(day);
  if (!n || !gap || gap.end - gap.start < 45 * MINUTE) return null;
  const what = late.length === 1 ? `${late[0]!.name} ${n === 1 ? `${late[0]!.noun} is` : `${late[0]!.noun}s are`}` : `things in ${list(late.map((w) => w.name))} are`;
  return { id: 'overdue-work', weight: 72, roots: ['work', 'calendar'], area: 'work', text: `${capital(word(n))} ${what} overdue. You’re free ${isNow(gap, day) ? `until ${clock(gap.end, day.tz)}` : `from ${clock(gap.start, day.tz)} to ${clock(gap.end, day.tz)}`}.` };
};

const spending: Rule = (day) => {
  if (day.usualByNow === null || day.week < day.usualByNow * 1.35 || day.week - day.usualByNow < 100_000) return null;
  return { id: 'spending', weight: 55, roots: ['expenses'], area: 'expenses', text: `You’ve spent ${inr(day.week)} this week, ${inr(day.week - day.usualByNow)} more than usual by ${weekdayName(day.today)}.${day.top ? ` ${day.top.name} is the biggest part, at ${inr(day.top.amount)}.` : ''}` };
};

const tomorrow: Rule = (day) => {
  if (day.hour < 19) return null;
  const next = new Date(Date.parse(`${day.today}T00:00:00Z`) + 24 * HOUR).toISOString().slice(0, 10);
  const calls = day.calls.filter((c) => onDay(c.start, next, day.tz));
  if (!calls.length) return null;
  return { id: 'tomorrow', weight: 64, roots: ['calendar'], area: 'work', text: `Tomorrow starts with “${calls[0]!.title}” at ${clock(calls[0]!.start, day.tz)}${calls.length > 1 ? `, the first of ${word(calls.length)} calls` : ''}.` };
};

const lateCall: Rule = (day) => {
  const last = day.calls.filter((c) => onDay(c.start, day.today, day.tz) && c.end > day.now).sort((a, b) => b.end - a.end)[0];
  if (day.hour < 12 || !last || local(last.end, day.tz).hour < 20) return null;
  const often = day.orders >= 3 ? ` You’ve ordered in ${word(day.orders)} times this week.` : '';
  return { id: 'late-call', weight: 46, roots: often ? ['calendar', 'food'] : ['calendar'], area: 'food', text: `Your last call ends at ${clock(last.end, day.tz)}, so plan dinner before it.${often}` };
};

const logMeal: Rule = (day) => (day.unlogged ? { id: 'log-meal', weight: 45, roots: ['expenses', 'food'], area: 'food', text: `You paid ${day.unlogged.merchant} at ${clock(day.unlogged.at, day.tz)}, and no meal is logged since. Tap + to add it.` } : null);

const walk: Rule = (day) => {
  if (day.steps === null || !day.usualSteps || day.hour < 12 || day.hour >= 20) return null;
  if (day.steps > day.usualSteps * Math.min(1, (day.hour - 7) / 14) * 0.6) return null;
  const gap = gaps(day).find((g) => g.end - g.start >= 20 * MINUTE && g.start - day.now < 4 * HOUR) ?? (day.now >= day.hours.end ? { start: day.now, end: day.now + HOUR } : undefined);
  if (!gap) return null;
  const aqi = day.air?.aqi ?? null;
  const bad = aqi !== null && aqi > 150;
  return { id: 'walk', weight: 42, roots: bad ? ['steps', 'weather'] : ['steps', 'calendar'], area: 'health',
    text: `Fewer steps than usual so far. ${bad ? `The air is poor, with an AQI of ${aqi}, so walk indoors if you can.` : `You’re free ${isNow(gap, day) ? 'now' : `at ${clock(gap.start, day.tz)}`} if you want a walk.`}` };
};

const rain: Rule = (day) => {
  const from = day.air?.rainFrom;
  if (!from || from < day.now || from - day.now > 8 * HOUR) return null;
  return { id: 'rain', weight: 40, roots: ['weather'], area: 'health', text: `Rain is likely from ${clock(from, day.tz)}.` };
};
const birthday: Rule = (day) => {
  const b = day.birthdays.filter((x) => daysBetween(day.today, x.day) >= 0 && daysBetween(day.today, x.day) <= 1).sort((x, y) => x.day.localeCompare(y.day))[0];
  return b ? { id: 'birthday', weight: b.day === day.today ? 68 : 48, roots: ['birthdays'], area: 'messages', text: `It’s ${b.name}’s birthday ${when(b.day, day.today)}.` } : null;
};
const market: Rule = (day) => {
  const i = day.investments;
  return i && i.percent !== null && Math.abs(i.percent) >= 1.5 ? { id: 'market', weight: 36, roots: ['investments'], area: 'investments', text: `Your investments moved ${percent(i.percent)} on ${shortDay(i.day)}.` } : null;
};
const quiet: Rule = (day) => {
  const q = day.quiet[0];
  if (!q) return null;
  const since = local(q.since, day.tz).day;
  return { id: 'quiet', weight: 34, roots: [], area: 'work', text: `${q.name} hasn’t updated since ${daysBetween(since, day.today) < 7 ? weekdayName(since) : shortDay(since)}.` };
};

export const RULES: { id: string; name: string; rule: Rule }[] = [
  { id: 'trip', name: 'Trains and flights, and calls that clash', rule: trip },
  { id: 'double-charge', name: 'The same payment twice', rule: doubleCharge },
  { id: 'reply-first', name: 'Someone you’re about to meet is waiting', rule: replyFirst },
  { id: 'collision', name: 'A bill and a SIP going out together', rule: collision },
  { id: 'bill-soon', name: 'Bills and auto-pays coming up', rule: billSoon },
  { id: 'short-night', name: 'A short night before a full day', rule: shortNight },
  { id: 'overdue-work', name: 'Overdue work, and time to do it', rule: overdueWork },
  { id: 'birthday', name: 'Birthdays', rule: birthday },
  { id: 'tomorrow', name: 'How tomorrow starts', rule: tomorrow },
  { id: 'waiting', name: 'Replies that have waited a while', rule: waitingLong },
  { id: 'spending', name: 'Spending more than usual', rule: spending },
  { id: 'late-call', name: 'A late call and dinner', rule: lateCall },
  { id: 'log-meal', name: 'Food you paid for but haven’t logged', rule: logMeal },
  { id: 'walk', name: 'Fewer steps, a free gap and the air outside', rule: walk },
  { id: 'rain', name: 'Rain on the way', rule: rain },
  { id: 'market', name: 'A big move in your investments', rule: market },
  { id: 'quiet', name: 'A source that has stopped updating', rule: quiet },
];

export function signals(day: Day, off: string[] = []): Signal[] {
  const found = RULES.filter((r) => !off.includes(r.id)).map((r) => r.rule(day)).filter((s) => s !== null);
  const has = (id: string) => found.some((s) => s.id === id);
  return found.filter((s) => !(s.id === 'bill-soon' && has('collision') && s.weight < 80) && !(s.id === 'waiting' && has('reply-first'))).sort((a, b) => b.weight - a.weight);
}
