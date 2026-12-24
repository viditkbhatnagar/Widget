import type { Hub, PaymentRow } from './hub.ts';
import { inr, percent, plural } from './money.ts';
import { longestGap, RULES, signals, type Area, type Coming, type Day, type Root } from './rules.ts';
import { CATEGORY_NAMES, type Category } from './sms/merchants.ts';
import { addDays, at, clock, DAY, dayAt, daysBetween, HOUR, hoursMinutes, local, MINUTE, monday, monthName, shortDay, weekdayName, when } from './time.ts';

/** The next date a monthly SIP goes out. Days past the end of a month fall on its last day. */
export function nextMonthly(dayOfMonth: number, today: string): string {
  const pick = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}-${String(Math.min(dayOfMonth, new Date(Date.UTC(year, month, 0)).getUTCDate())).padStart(2, '0')}`;
  const [y, m] = today.split('-').map(Number) as [number, number];
  const thisMonth = pick(y, m);
  return thisMonth >= today ? thisMonth : m === 12 ? pick(y + 1, 1) : pick(y, m + 1);
}

const counted = (p: PaymentRow) => p.currency === 'INR' && (p.nature === 'spend' || p.nature === 'refund');
const signed = (p: PaymentRow) => (p.nature === 'refund' ? -p.amount : p.amount);
const total = (list: PaymentRow[]) => list.filter(counted).reduce((s, p) => s + signed(p), 0);

export interface Worth { value: number; invested: number | null; change: number | null; percent: number | null; day: string; each: { isin: string; name: string; kind: 'stock' | 'fund'; quantity: number; value: number | null; percent: number | null; gain: number | null }[] }
export function worth(hub: Hub): Worth | null {
  if (!hub.holdings.length) return null;
  let value = 0; let was = 0; let known = 0; let invested = 0; let allCosts = true; let day = '';
  const each = hub.holdings.map((h) => {
    const p = hub.prices[h.isin];
    const now = p ? h.quantity * p.price * 100 : null;
    if (now !== null) {
      value += now;
      if (p!.previous) { was += h.quantity * p!.previous * 100; known += now; }
      if (h.average) invested += h.quantity * h.average * 100; else allCosts = false;
      if (p!.day > day) day = p!.day;
    }
    return { isin: h.isin, name: h.name, kind: h.kind, quantity: h.quantity, value: now === null ? null : Math.round(now), percent: p?.previous ? (p.price / p.previous - 1) * 100 : null, gain: now !== null && h.average ? Math.round(now - h.quantity * h.average * 100) : null };
  }).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return { value: Math.round(value), invested: allCosts && value ? Math.round(invested) : null, change: was ? Math.round(known - was) : null, percent: was ? (known / was - 1) * 100 : null, day, each };
}

function doubles(list: PaymentRow[], now: number): Day['doubles'] {
  const recent = list.filter((p) => p.nature === 'spend' && p.how !== 'cash' && now - p.at < 36 * HOUR && now >= p.at);
  const found: Day['doubles'] = [];
  recent.forEach((a, i) => {
    const b = recent.slice(i + 1).find((x) => x.merchant === a.merchant && x.amount === a.amount && x.at - a.at <= 15 * MINUTE);
    if (b && !list.some((r) => r.nature === 'refund' && r.merchant === a.merchant && r.amount === a.amount && r.at >= a.at)) found.push({ merchant: a.merchant, amount: a.amount, apart: Math.max(1, Math.round((b.at - a.at) / MINUTE)) });
  });
  return found;
}

/** Food paid for in the last three hours, with no meal logged from just before it. */
function unlogged(hub: Hub, now: number): Day['unlogged'] {
  const p = hub.payments.filter((x) => x.nature === 'spend' && ((x.category === 'food_order' && x.amount >= 8_000) || (x.category === 'eating_out' && x.amount >= 20_000)) && now - x.at > 20 * MINUTE && now - x.at < 3 * HOUR).at(-1);
  return p && !hub.meals.some((m) => m.at > p.at - 45 * MINUTE) ? { merchant: p.merchant, at: p.at } : null;
}

export function buildDay(hub: Hub, now: number, tz: string): Day {
  const here = local(now, tz);
  const today = here.day;
  const week = monday(today);
  const dayOf = (ms: number) => dayAt(ms, tz);
  const spent = hub.payments.filter(counted).map((p) => ({ p, day: dayOf(p.at) }));
  const between = (a: string, b: string) => spent.reduce((s, x) => (x.day >= a && x.day <= b ? s + signed(x.p) : s), 0);
  const first = spent[0]?.day;
  const past = [1, 2, 3, 4].map((n) => addDays(week, -7 * n)).filter((s) => first && s >= first).map((s) => between(s, addDays(s, daysBetween(week, today))));
  const byCategory = new Map<Category, number>();
  for (const x of spent) if (x.day >= week) byCategory.set(x.p.category, (byCategory.get(x.p.category) ?? 0) + signed(x.p));
  const top = [...byCategory].sort((a, b) => b[1] - a[1])[0];
  const steps = Object.entries(hub.health).filter(([d, h]) => d < today && d >= addDays(today, -8) && h.steps).map(([, h]) => h.steps!);
  const w = worth(hub);
  const LIMIT: Record<string, number> = { health: 40 * HOUR, prices: 5 * DAY };
  const NAMES: Record<string, string> = { health: 'Apple Health', prices: 'Fund and share prices' };
  return {
    now, tz, today, hour: here.hour,
    hours: { start: at(today, hub.settings.dayStarts, tz), end: at(today, hub.settings.dayEnds, tz) },
    sleepTarget: hub.settings.sleepTarget,
    calls: [...hub.calls].sort((a, b) => a.start - b.start).filter((c, i, all) => all.findIndex((o) => o.start === c.start && o.end === c.end && o.title === c.title) === i),
    work: Object.values(hub.work),
    waiting: [...hub.replies.map((r) => ({ who: r.who || 'Someone', app: r.app, address: null, at: r.at, asks: r.auto ? r.auto.asks || r.auto.missedCall : true })), ...Object.entries(hub.mail).flatMap(([, list]) => list.map((m) => ({ who: m.from || m.address, app: 'Gmail', address: m.address, at: m.at, asks: true })))],
    tasks: [...hub.tasks.filter((t) => !t.doneAt), ...hub.reminders],
    birthdays: hub.birthdays, trips: hub.trips,
    sleep: hub.health[today]?.sleep ?? null, steps: hub.health[today]?.steps ?? null,
    usualSteps: steps.length >= 3 ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length) : null,
    week: between(week, today), usualByNow: past.length >= 2 ? Math.round(past.reduce((a, b) => a + b, 0) / past.length) : null,
    top: top && top[1] > 0 ? { name: CATEGORY_NAMES[top[0]], amount: top[1] } : null,
    orders: spent.filter((x) => x.day >= week && x.p.category === 'food_order' && x.p.nature === 'spend').length,
    unlogged: unlogged(hub, now),
    doubles: doubles(hub.payments, now),
    coming: [...hub.bills.filter((b) => !b.paid && b.dueOn >= today).map((b) => ({ id: b.id, kind: b.kind, title: b.title, amount: b.amount, dueOn: b.dueOn })),
      ...hub.sips.map((s): Coming => ({ id: s.id, kind: 'sip', title: s.name, amount: s.amount, dueOn: nextMonthly(s.day, today) }))].sort((a, b) => a.dueOn.localeCompare(b.dueOn) || b.amount - a.amount),
    investments: w && w.day ? { percent: w.percent, day: w.day } : null,
    air: hub.air && now - hub.air.at < 6 * HOUR ? hub.air : null,
    quiet: Object.entries(LIMIT).filter(([k, limit]) => hub.seen[k] && now - hub.seen[k]! > limit).map(([k]) => ({ name: NAMES[k]!, since: hub.seen[k]! })),
  };
}

const icon = (p: PaymentRow) => (p.nature === 'investment' ? 'investment' : p.nature === 'card_payment' || p.nature === 'own_transfer' ? 'transfer' : p.nature === 'income' ? 'income' : p.nature === 'cash' ? 'cash' : p.category);
const natureNote: Partial<Record<PaymentRow['nature'], string>> = { investment: 'Investing, not counted', card_payment: 'Card bill, not counted', own_transfer: 'Your own transfer, not counted', income: 'Money in', cash: 'Cash taken out, not counted', refund: 'Refund' };
const amountText = (p: PaymentRow) => `${p.out ? '' : '+'}${p.currency === 'INR' ? inr(p.amount, p.amount < 10_000_00) : `${p.currency} ${(p.amount / 100).toFixed(2)}`}`;

/** The first sentence says it, and the rest explains it. */
const split = (text: string) => { const m = /^(.+?[.!?]”?) (?=[A-Z“])(.+)$/.exec(text); return { lead: (m?.[1] ?? text).replace(/\.$/, ''), more: m?.[2] ?? null }; };

export type Screen = ReturnType<typeof look>;
/** Everything the app and its widgets show, already in words. A brief one leaves out the long lists. */
export function look(hub: Hub, now: number, tz: string, brief = false) {
  const day = buildDay(hub, now, tz);
  const { today } = day;
  const midnight = at(today, '00:00', tz);
  const dayOf = (ms: number) => dayAt(ms, tz);
  const place = (ms: number) => Math.max(0, Math.min(1, (ms - midnight) / DAY));
  const found = signals(day, hub.settings.off);
  const calls = day.calls.filter((c) => dayOf(c.start) === today);
  const left = calls.filter((c) => c.end > now);
  const w = worth(hub);
  const { showAmounts } = hub.settings;

  const late = day.work.reduce((s, x) => s + x.overdue, 0);
  const due = day.work.reduce((s, x) => s + x.dueToday, 0);
  const apps = new Map<string, number>();
  for (const x of day.waiting) apps.set(x.app, (apps.get(x.app) ?? 0) + 1);
  const meals = hub.meals.filter((m) => dayOf(m.at) === today);
  const kcal = meals.reduce((s, m) => s + (m.kcal ?? 0), 0);
  const todayRows = hub.payments.filter((p) => dayOf(p.at) === today);
  const sip = day.coming.find((c) => c.kind === 'sip');

  /** Each part of the day as one figure and a word or two, with a longer line for the app. */
  const count = (n: number, one: string, many: string) => ({ figure: String(n), unit: n === 1 ? one : many });
  const waitingIn = [...apps].map(([a, n]) => (apps.size > 1 ? `${n} ${a}` : a)).slice(0, 2).join(', ');
  const tiles: { area: Area; label: string; figure: string; unit: string; note: string }[] = [
    { area: 'work', label: 'Work', ...(left.length ? count(left.length, 'call left', 'calls left') : calls.length ? { figure: 'Done', unit: 'with calls' } : { figure: '0', unit: 'calls' }),
      note: late ? `${late} overdue${day.work.length === 1 ? ` in ${day.work[0]!.name}` : ''}` : due ? `${due} due today` : left[0] ? `Next at ${clock(Math.max(left[0].start, midnight), tz)}` : day.tasks.length ? plural(day.tasks.length, 'task') : 'Nothing due' },
    { area: 'messages', label: 'Messages', ...count(day.waiting.length, 'waiting', 'waiting'), note: waitingIn || 'No one is waiting' },
    { area: 'expenses', label: 'Spending', figure: inr(total(todayRows)), unit: 'today', note: `${inr(day.week)} this week` },
    { area: 'food', label: 'Food', ...(kcal ? { figure: kcal.toLocaleString('en-IN'), unit: 'kcal' } : count(meals.length, 'meal', 'meals')), note: day.orders ? `${plural(day.orders, 'order')} this week` : meals.length ? `${plural(meals.length, 'meal')} so far` : 'Nothing logged yet' },
    { area: 'health', label: 'Health', figure: day.steps === null ? '–' : day.steps.toLocaleString('en-IN'), unit: 'steps', note: day.sleep === null ? (day.air?.aqi ? `Air quality ${day.air.aqi}` : 'No sleep recorded') : `Slept ${hoursMinutes(day.sleep)}` },
    { area: 'investments', label: 'Investments', figure: !w ? '–' : w.percent === null ? (showAmounts && w.value ? inr(w.value) : '–') : percent(w.percent), unit: !w ? 'not added' : w.day ? `on ${shortDay(w.day)}` : 'no prices yet', note: !w ? 'Import from Zerodha' : sip ? `SIP ${when(sip.dueOn, today)}` : showAmounts ? inr(w.value) : 'Up to date' },
  ];

  const night = hub.health[today]?.night ?? [];
  const gap = longestGap(day);
  const strip = {
    now: place(now),
    sleep: night.filter(([, e]) => e > midnight).map(([s, e]) => ({ from: place(s), to: place(e) })),
    calls: calls.map((c) => ({ from: place(c.start), to: place(c.end) })),
    free: gap && gap.end - gap.start >= 45 * MINUTE && left.length ? { from: place(gap.start), to: place(gap.end) } : null,
    meals: meals.map((m) => place(m.at)),
    payments: todayRows.filter((p) => p.out && p.nature === 'spend').map((p) => place(p.at)),
    trips: hub.trips.filter((t) => t.day === today && t.start).map((t) => place(t.start!)),
  };

  const week = monday(today);
  const month = `${today.slice(0, 8)}01`;
  const spent = hub.payments.map((p) => ({ p, day: dayOf(p.at) }));
  const share = new Map<Category, number>();
  for (const x of spent) if (counted(x.p) && x.day >= month) share.set(x.p.category, (share.get(x.p.category) ?? 0) + signed(x.p));
  const monthTotal = [...share.values()].reduce((s, v) => s + Math.max(0, v), 0);
  const groups = new Map<string, PaymentRow[]>();
  if (!brief) for (const x of [...spent].reverse()) if (x.day >= addDays(today, -45)) groups.set(x.day, [...(groups.get(x.day) ?? []), x.p]);

  const quietText = left.length ? 'Nothing needs you right now.' : 'Nothing needs you right now, and your calls are done.';
  const empty = !hub.payments.length && !hub.calls.length && !Object.keys(hub.health).length && !hub.holdings.length;
  const mins = (n: number) => Math.round(n / MINUTE);
  const ago = (ms: number | undefined) => { if (!ms) return null; const m = mins(now - ms); return m < 2 ? 'Just now' : m < 60 ? `${m} min ago` : m < 24 * 60 ? `${Math.floor(m / 60)} h ago` : dayOf(ms) >= addDays(today, -6) ? weekdayName(dayOf(ms)) : shortDay(dayOf(ms)); };

  return {
    weekday: weekdayName(today), date: String(Number(today.slice(8))), month: monthName(today), updated: clock(now, tz), hour: day.hour,
    headline: empty ? 'Connect a few things and your day shows up here.' : found[0]?.text ?? quietText,
    ...split(empty ? 'Your day shows up here. Connect a few things to start.' : found[0]?.text ?? quietText),
    roots: (found[0]?.roots ?? []) as Root[],
    alert: found[1] && found[1].weight >= 50 ? found[1].text : null,
    alertRoots: (found[1] && found[1].weight >= 50 ? found[1].roots : []) as Root[],
    signals: found.map((s) => ({ id: s.id, text: s.text, ...split(s.text), roots: s.roots, area: s.area })),
    tiles, strip, empty,
    /** What each part of the dial stands for, for when a finger moves over it. */
    moments: brief ? [] : [
      ...strip.sleep.map((x) => ({ ...x, title: 'Asleep', note: day.sleep === null ? '' : hoursMinutes(day.sleep) })),
      ...calls.map((c) => ({ from: place(c.start), to: place(c.end), title: c.title, note: `${clock(c.start, tz)} – ${clock(c.end, tz)}` })),
      ...hub.trips.filter((t) => t.day === today && t.start).map((t) => ({ from: place(t.start!), to: place(t.start!), title: t.title, note: 'Leaves' })),
      ...meals.map((m) => ({ from: place(m.at), to: place(m.at), title: m.what, note: m.kcal ? `${m.kcal} kcal` : '' })),
      ...todayRows.filter((p) => p.out && p.nature === 'spend').map((p) => ({ from: place(p.at), to: place(p.at), title: p.merchant, note: amountText(p) })),
      ...(strip.free ? [{ ...strip.free, title: 'Free', note: '' }] : []),
    ],
    /** What the middle of the dial says: the next thing, or how the day stands. */
    middle: ((): { big: string; small: string } => {
      const n = left[0];
      if (n) return n.start <= now ? { big: clock(n.end, tz), small: `${n.title} ends` } : { big: clock(n.start, tz), small: n.title };
      const t = day.calls.find((c) => dayOf(c.start) === addDays(today, 1));
      return t && day.hour >= 17 ? { big: clock(t.start, tz), small: 'Tomorrow' } : { big: String(Number(today.slice(8))), small: weekdayName(today) };
    })(),
    next: left[0] ? { title: left[0].title, time: left[0].start <= now ? `Now, until ${clock(left[0].end, tz)}` : clock(left[0].start, tz) } : null,
    calls: calls.map((c) => ({ title: c.title, time: `${clock(c.start, tz)} – ${clock(c.end, tz)}`, calendar: c.calendar, past: c.end <= now, now: c.start <= now && c.end > now })),
    tomorrow: day.calls.filter((c) => dayOf(c.start) === addDays(today, 1)).map((c) => ({ title: c.title, time: clock(c.start, tz), calendar: c.calendar, past: false, now: false })),
    trips: hub.trips.filter((t) => t.day >= today).sort((a, b) => a.day.localeCompare(b.day)).map((t) => ({ id: t.code, kind: t.kind, title: t.title, when: `${t.day === today ? 'Today' : t.day === addDays(today, 1) ? 'Tomorrow' : `${weekdayName(t.day).slice(0, 3)}, ${shortDay(t.day)}`}${t.start ? `, ${clock(t.start, tz)}` : ''}`, code: t.code })),
    tasks: [...hub.tasks.filter((t) => !t.doneAt).map((t) => ({ id: t.id, title: t.title, note: null as string | null })), ...hub.reminders.map((r, i) => ({ id: `reminder-${i}`, title: r.title, note: r.due ? (dayOf(r.due) < today ? 'Overdue' : `Reminders, ${when(dayOf(r.due), today)}`) : 'Reminders' }))],
    replies: [...hub.replies].reverse().map((r) => ({ id: r.id, who: r.who || 'Someone', app: r.app, auto: !!r.auto, when: ago(r.at),
      text: !r.auto ? r.text : r.auto.missedCall ? 'Missed call' : r.auto.count > 1 ? `${r.auto.count} messages${r.auto.asks ? ', asked you something' : ''}` : r.auto.asks ? 'Asked you something' : 'New message' })),
    mail: Object.entries(hub.mail).map(([account, list]) => ({ account, waiting: list.map((m) => ({ who: m.from || m.address, subject: m.subject, when: ago(m.at) })) })),
    work: Object.entries(hub.work).map(([id, x]) => ({ id, name: x.name, text: x.overdue ? `${x.overdue} overdue, ${x.open} open` : x.dueToday ? `${x.dueToday} due today, ${x.open} open` : `${x.open} open`, late: x.overdue > 0 })),
    money: {
      today: inr(total(todayRows)), week: inr(day.week), month: inr(monthTotal), monthName: monthName(today),
      compare: day.usualByNow === null ? null : Math.abs(day.week - day.usualByNow) < 10_000 ? 'About the same as usual' : `${inr(Math.abs(day.week - day.usualByNow))} ${day.week > day.usualByNow ? 'more' : 'less'} than usual by ${weekdayName(today)}`,
      over: day.usualByNow !== null && day.week > day.usualByNow * 1.35,
      week7: Array.from({ length: 7 }, (_, i) => { const d = addDays(week, i); const v = spent.reduce((s, x) => (x.day === d && counted(x.p) ? s + signed(x.p) : s), 0); return { day: weekdayName(d).slice(0, 1), amount: Math.max(0, v) / 100, today: d === today, text: inr(v) }; }),
      categories: [...share].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([key, v]) => ({ key, name: CATEGORY_NAMES[key], amount: inr(v), share: monthTotal ? v / monthTotal : 0 })),
      days: [...groups].map(([d, list]) => ({ label: d === today ? 'Today' : d === addDays(today, -1) ? 'Yesterday' : `${weekdayName(d)}, ${shortDay(d)}`, total: inr(total(list)),
        payments: list.map((p) => ({ id: p.id, merchant: p.merchant, icon: icon(p), category: p.category, note: natureNote[p.nature] ?? CATEGORY_NAMES[p.category], detail: [clock(p.at, tz), p.how === 'cash' ? 'Cash' : [p.bank, p.account && `••${p.account.slice(-4)}`].filter(Boolean).join(' ')].filter(Boolean).join(', '), amount: amountText(p), out: p.out, counted: counted(p) })) })),
      coming: day.coming.filter((c) => daysBetween(today, c.dueOn) <= 45).map((c) => ({ id: c.id, kind: c.kind, title: c.title, amount: inr(c.amount), when: c.dueOn === today ? 'Today' : c.dueOn === addDays(today, 1) ? 'Tomorrow' : shortDay(c.dueOn), soon: daysBetween(today, c.dueOn) <= 3 })),
    },
    investments: w ? { value: inr(w.value), change: w.change === null ? null : `${w.change > 0 ? '+' : ''}${inr(w.change)}`, percent: w.percent === null ? null : percent(w.percent), up: (w.change ?? 0) >= 0,
      gain: w.invested === null ? null : `${w.value >= w.invested ? '+' : ''}${inr(w.value - w.invested)} overall`, day: w.day ? shortDay(w.day) : null,
      each: (brief ? [] : w.each).map((e) => ({ id: e.isin, name: e.name, kind: e.kind, quantity: `${Number(e.quantity.toFixed(3)).toLocaleString('en-IN')} ${e.kind === 'fund' ? 'units' : e.quantity === 1 ? 'share' : 'shares'}`, value: e.value === null ? 'No price yet' : inr(e.value), percent: e.percent === null ? null : percent(e.percent), up: (e.percent ?? 0) >= 0 })) } : null,
    food: { kcal, protein: meals.reduce((s, m) => s + (m.protein ?? 0), 0), orders: day.orders, meals: [...meals].reverse().map((m) => ({ id: m.id, what: m.what, time: clock(m.at, tz), kcal: m.kcal })) },
    health: { steps: day.steps, usual: day.usualSteps, sleep: day.sleep === null ? null : hoursMinutes(day.sleep), air: day.air ? { aqi: hub.air!.aqi, temp: hub.air!.temp, place: hub.air!.place } : null,
      week: Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 6); return { day: weekdayName(d).slice(0, 1), steps: hub.health[d]?.steps ?? 0, sleep: hub.health[d]?.sleep ?? 0, today: d === today }; }) },
    seen: Object.fromEntries(Object.keys(hub.seen).map((k) => [k, ago(hub.seen[k])])),
    rules: RULES.map((r) => ({ id: r.id, name: r.name, on: !hub.settings.off.includes(r.id) })),
    settings: hub.settings,
    counts: { payments: hub.payments.length, holdings: hub.holdings.length, sips: hub.sips.length, bills: hub.bills.length },
  };
}
