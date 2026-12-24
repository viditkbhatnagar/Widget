import { estimateFood } from './food.ts';
import { bsePrices, fundPrices, nsePrices, type Price } from './prices.ts';
import { readSms, type Payment } from './sms/parse.ts';
import { cleanMerchant, type Category, type Nature } from './sms/merchants.ts';
import { addDays, DAY, dayAt, HOUR } from './time.ts';
import { readTrip, type Trip } from './trips.ts';

export interface PaymentRow {
  id: string; at: number; out: boolean; amount: number; currency: string; merchant: string; category: Category; nature: Nature;
  how: Payment['instrument'] | 'cash'; account: string | null; bank: string | null;
}
export interface Bill { id: string; kind: 'card_bill' | 'bill' | 'autopay'; title: string; amount: number; dueOn: string; paid: boolean }
export interface Sip { id: string; name: string; amount: number; day: number }
export interface Holding { isin: string; kind: 'stock' | 'fund'; symbol: string; name: string; quantity: number; average: number | null }
export interface Meal { id: string; at: number; what: string; kcal: number | null; protein: number | null }
export interface Task { id: string; title: string; at: number; doneAt: number | null }
export interface HealthDay { steps?: number; sleep?: number; energy?: number; exercise?: number; night?: [number, number][] }
export interface CallRow { title: string; start: number; end: number; calendar: string; people: string[] }
export interface MailRow { from: string; address: string; subject: string; at: number }
/** Someone waiting for an answer. Shared by hand with its text, or noticed from a notification without it. */
export interface Reply { id: string; who: string; app: string; text: string; at: number; auto?: { count: number; asks: boolean; missedCall: boolean } }
/** Counts from a work tool such as Jira or GitLab. */
export interface WorkCount { name: string; overdue: number; dueToday: number; open: number; noun: string }
export interface Air { aqi: number | null; temp: number | null; feels: number | null; rainFrom: number | null; place: string; at: number }

export interface Settings { dayStarts: string; dayEnds: string; sleepTarget: number; showAmounts: boolean; off: string[]; ownAccounts: string[]; ownNames: string[]; ignoredChats: string[] }

export interface Hub {
  v: 1;
  payments: PaymentRow[];
  learned: Record<string, { category: Category; nature: Nature }>;
  bills: Bill[];
  sips: Sip[];
  holdings: Holding[];
  prices: Record<string, Omit<Price, 'isin'>>;
  unitsSeen: string[];
  meals: Meal[];
  tasks: Task[];
  health: Record<string, HealthDay>;
  calls: CallRow[];
  work: Record<string, WorkCount>;
  replies: Reply[];
  trips: Trip[];
  reminders: { title: string; due: number | null }[];
  birthdays: { name: string; day: string }[];
  air: Air | null;
  mail: Record<string, MailRow[]>;
  /** When each source last sent something. */
  seen: Record<string, number>;
  settings: Settings;
}

export const emptyHub = (): Hub => ({
  v: 1, payments: [], learned: {}, bills: [], sips: [], holdings: [], prices: {}, unitsSeen: [], meals: [], tasks: [], health: {}, calls: [], work: {}, replies: [], trips: [], reminders: [], birthdays: [], air: null, mail: {}, seen: {},
  settings: { dayStarts: '10:00', dayEnds: '19:00', sleepTarget: 450, showAmounts: true, off: [], ownAccounts: [], ownNames: [], ignoredChats: [] },
});

let counter = 0;
export const newId = (now: number) => `${now.toString(36)}${(counter++ % 1296).toString(36).padStart(2, '0')}${Math.floor(Math.random() * 46656).toString(36).padStart(3, '0')}`;

/** A short, stable code for spotting the same thing twice. */
function code(text: string): string {
  let a = 0x811c9dc5; let b = 0x1000193;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b);
  }
  return ((a >>> 0).toString(36) + (b >>> 0).toString(36)).padStart(13, '0');
}

const UNITS = /\b(?:sip|purchase|switch.?in|allotment|allotted)\b.*?\b(?:under|in|of|for) (.+?) for (?:rs\.?|inr|₹) ?([\d,.]+\d).*?\bnav(?: of)?(?: rs\.?| inr| ₹)? ?([\d,.]+\d).*?([\d,]+\.\d+) units/i;
/** A fund house's note that a SIP bought units. */
export function readUnits(message: string): { fund: string; amount: number; nav: number; units: number } | null {
  const text = message.normalize('NFKC').replace(/\s+/g, ' ');
  const m = UNITS.exec(text);
  if (!m) return null;
  const n = (s: string) => Number(s.replaceAll(',', ''));
  const fund = m[1]!.replace(/^.*?\bfolio(?: no\.?)? ?[\w/ -]*? (?:under|in|of) /i, '').trim();
  const reading = { fund, amount: Math.round(n(m[2]!) * 100), nav: n(m[3]!), units: n(m[4]!) };
  return reading.units > 0 && reading.nav > 0 ? reading : null;
}
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !/^(fund|direct|plan|growth|regular|option|the)$/.test(w)));

/** "Microsoft Teams" and "Teams" are the same app. */
export const appName = (name: string) => name.replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim().replace(/^microsoft /i, '').replace(/^wa business$/i, 'WhatsApp Business');
export const chatKey = (app: string, who: string) => `${app}|${who}`.toLowerCase();

/** `quiet` marks a change that no screen shows, so the widgets needn't be drawn again. iOS allows them only so many updates a day. */
export interface Outcome { hub: Hub; said: string; changed: boolean; quiet?: boolean }

/** Reads a message from a bank or fund house. The message itself is never kept. */
export function takeMessage(hub: Hub, message: string, now: number, tz: string): Outcome {
  const same = (said: string): Outcome => ({ hub, said, changed: false });
  const units = readUnits(message);
  if (units) {
    const mark = code(`${units.fund}|${units.amount}|${units.units}|${units.nav}`);
    if (hub.unitsSeen.includes(mark)) return same('Already added');
    const wanted = words(units.fund);
    const match = hub.holdings.filter((h) => h.kind === 'fund').map((h) => {
      const price = hub.prices[h.isin]?.price;
      const near = price ? Math.abs(price - units.nav) / units.nav : 1;
      return { h, shared: [...words(h.name)].filter((w) => wanted.has(w)).length, near };
    }).filter((x) => x.shared >= 2 || (x.shared >= 1 && x.near < 0.05)).sort((a, b) => b.shared - a.shared || a.near - b.near)[0];
    if (!match) return same(`A SIP in ${units.fund} went through. Import your holdings to include it.`);
    const total = match.h.quantity + units.units;
    const average = match.h.average === null ? null : (match.h.average * match.h.quantity + units.nav * units.units) / total;
    return { changed: true, said: `Added ${units.units} units of ${match.h.name}`, hub: { ...hub, unitsSeen: [...hub.unitsSeen, mark].slice(-200), seen: { ...hub.seen, bank: now },
      holdings: hub.holdings.map((h) => (h === match.h ? { ...h, quantity: Math.round(total * 1e4) / 1e4, average } : h)) } };
  }

  const trip = readTrip(message, now, tz);
  if (trip) {
    const known = hub.trips.find((t) => t.code === trip.code);
    // A later message about the same booking may leave out the time.
    const next = known ? { ...known, ...trip, start: trip.start ?? known.start } : trip;
    return { changed: true, said: `${trip.title} is on your calendar`, hub: { ...hub, trips: [...hub.trips.filter((t) => t.code !== trip.code), next], seen: { ...hub.seen, bank: now } } };
  }

  const r = readSms(message, { now, tz, ownAccounts: hub.settings.ownAccounts, ownNames: hub.settings.ownNames });
  if (r.type === 'ignored') return same({ code: 'That’s a one-time code, so nothing was kept', offer: 'That’s an offer, not a payment', not_done: 'That payment didn’t go through', request: 'That’s a request, not a payment', balance: 'That’s only a balance', notice: 'Nothing to add', not_money: 'No payment in that message' }[r.why]);
  if (r.type === 'upcoming') {
    const id = code(`${r.kind}|${r.title}|${r.dueOn}`);
    const bill: Bill = { id, kind: r.kind, title: r.title, amount: r.amount, dueOn: r.dueOn, paid: false };
    const known = hub.bills.find((b) => b.id === id);
    return { changed: true, said: `${r.title} is coming up`, hub: { ...hub, seen: { ...hub.seen, bank: now }, bills: known ? hub.bills.map((b) => (b.id === id ? { ...b, amount: r.amount } : b)) : [...hub.bills, bill] } };
  }
  const id = code(r.reference ? `${r.reference}|${r.amount}|${r.direction}` : `${r.at}|${r.amount}|${r.direction}|${r.merchant}|${r.account}`);
  if (hub.payments.some((p) => p.id === id)) return same('Already added');
  const learned = r.nature === 'spend' ? hub.learned[r.merchant.toLowerCase()] : undefined;
  const row: PaymentRow = { id, at: r.at, out: r.direction === 'out', amount: r.amount, currency: r.currency, merchant: r.merchant, category: learned?.category ?? r.category, nature: learned?.nature ?? r.nature, how: r.instrument, account: r.account, bank: r.bank };
  let bills = hub.bills;
  if (r.nature === 'card_payment') {
    const settled = bills.filter((b) => b.kind === 'card_bill' && !b.paid && b.amount <= r.amount * 1.02).sort((a, b) => a.dueOn.localeCompare(b.dueOn))[0];
    if (settled) bills = bills.map((b) => (b === settled ? { ...b, paid: true } : b));
  }
  return { changed: true, hub: { ...hub, bills, payments: [...hub.payments, row].sort((a, b) => a.at - b.at), seen: { ...hub.seen, bank: now } },
    said: row.nature === 'income' ? 'Money in' : row.nature === 'refund' ? `Refund from ${row.merchant}` : row.nature === 'investment' ? 'Investment noted' : row.nature === 'card_payment' ? 'Card payment noted' : row.nature === 'own_transfer' ? 'Transfer noted' : `Added ${row.merchant}` };
}

export type Action =
  | { do: 'meal'; what: string; kcal?: number | null; protein?: number | null; at?: number }
  | { do: 'meal-energy'; id: string; kcal: number; protein?: number | null }
  | { do: 'cash'; amount: number; what: string; category?: Category }
  | { do: 'task'; title: string }
  | { do: 'finish'; id: string }
  | { do: 'remove'; kind: 'payment' | 'meal' | 'bill' | 'task' | 'sip' | 'holding' | 'reply' | 'trip'; id: string }
  | { do: 'recategorise'; id: string; category: Category }
  | { do: 'not-spending'; id: string; nature: Nature }
  | { do: 'paid'; id: string }
  | { do: 'sip'; name: string; amount: number; day: number }
  | { do: 'holdings'; holdings: Holding[] }
  | { do: 'health'; days: Record<string, HealthDay> }
  | { do: 'calendar'; calls: CallRow[]; reminders: Hub['reminders']; birthdays: Hub['birthdays'] }
  | { do: 'work'; id: string; name: string; noun: string; due: (string | null)[] | null }
  | { do: 'reply'; who: string; app: string; text: string }
  | { do: 'seen-app'; app: string }
  | { do: 'ignore-chat'; id: string }
  | { do: 'air'; air: Air }
  | { do: 'mail'; account: string; waiting: MailRow[] | null }
  | { do: 'settings'; settings: Partial<Settings> };

export function act(hub: Hub, a: Action, now: number, tz: string): Outcome {
  const done = (changes: Partial<Hub>, said: string): Outcome => ({ hub: { ...hub, ...changes }, said, changed: true });
  const today = dayAt(now, tz);
  switch (a.do) {
    case 'meal': {
      const guess = a.kcal == null ? estimateFood(a.what) : null;
      const kcal = a.kcal ?? guess?.kcal ?? null;
      const what = a.what.trim().replace(/^./, (c) => c.toUpperCase()).slice(0, 160);
      return done({ meals: [...hub.meals, { id: newId(now), at: a.at ?? now, what, kcal, protein: a.protein ?? guess?.protein ?? null }] }, kcal === null ? `Logged ${what}` : `Logged ${what}, about ${kcal} kcal`);
    }
    case 'meal-energy': return done({ meals: hub.meals.map((m) => (m.id === a.id ? { ...m, kcal: a.kcal, protein: a.protein ?? m.protein } : m)) }, 'Updated');
    case 'cash': {
      const { name } = cleanMerchant(a.what || 'Cash');
      return done({ payments: [...hub.payments, { id: newId(now), at: now, out: true, amount: Math.round(a.amount * 100), currency: 'INR', merchant: name, category: a.category ?? hub.learned[name.toLowerCase()]?.category ?? 'other', nature: 'spend', how: 'cash', account: null, bank: null }] }, `Added ${name}`);
    }
    case 'task': return done({ tasks: [...hub.tasks, { id: newId(now), title: a.title.trim().slice(0, 120), at: now, doneAt: null }] }, 'Added');
    case 'finish': return done({ tasks: hub.tasks.map((t) => (t.id === a.id ? { ...t, doneAt: t.doneAt ? null : now } : t)) }, 'Done');
    case 'remove': {
      const keep = <T extends { id: string }>(list: T[]) => list.filter((x) => x.id !== a.id);
      return done(a.kind === 'payment' ? { payments: keep(hub.payments) } : a.kind === 'meal' ? { meals: keep(hub.meals) } : a.kind === 'bill' ? { bills: keep(hub.bills) } : a.kind === 'task' ? { tasks: keep(hub.tasks) } : a.kind === 'sip' ? { sips: keep(hub.sips) } : a.kind === 'reply' ? { replies: keep(hub.replies) } : a.kind === 'trip' ? { trips: hub.trips.filter((t) => t.code !== a.id) } : { holdings: hub.holdings.filter((h) => h.isin !== a.id) }, 'Removed');
    }
    case 'recategorise': {
      const p = hub.payments.find((x) => x.id === a.id);
      if (!p) return { hub, said: 'Not found', changed: false };
      const alike = p.merchant.toLowerCase();
      return done({ learned: { ...hub.learned, [alike]: { category: a.category, nature: 'spend' } }, payments: hub.payments.map((x) => (x.merchant.toLowerCase() === alike && x.nature === 'spend' ? { ...x, category: a.category } : x)) }, `${p.merchant} will go here from now on`);
    }
    case 'not-spending': {
      const p = hub.payments.find((x) => x.id === a.id);
      if (!p) return { hub, said: 'Not found', changed: false };
      return done({ learned: { ...hub.learned, [p.merchant.toLowerCase()]: { category: p.category, nature: a.nature } }, payments: hub.payments.map((x) => (x.id === a.id ? { ...x, nature: a.nature } : x)) }, 'Updated');
    }
    case 'paid': return done({ bills: hub.bills.map((b) => (b.id === a.id ? { ...b, paid: !b.paid } : b)) }, 'Updated');
    case 'sip': return done({ sips: [...hub.sips, { id: newId(now), name: a.name.trim(), amount: Math.round(a.amount * 100), day: a.day }] }, 'Added');
    case 'holdings': return done({ holdings: a.holdings, seen: { ...hub.seen, holdings: now } }, `Imported ${a.holdings.length} holdings`);
    case 'health': {
      const health = { ...hub.health };
      let any = false;
      for (const [day, h] of Object.entries(a.days)) {
        const before = health[day] ?? {};
        // Totals only grow during a day, so an empty reading from a locked phone can't wipe one.
        const most = (x?: number, y?: number) => (x || y ? Math.max(x ?? 0, y ?? 0) : undefined);
        const next: HealthDay = { steps: most(before.steps, h.steps), energy: most(before.energy, h.energy), exercise: most(before.exercise, h.exercise), sleep: h.sleep || before.sleep, night: h.night?.length ? h.night : before.night };
        if (h.steps || h.sleep) any = true;
        health[day] = next;
      }
      return done({ health: Object.fromEntries(Object.entries(health).filter(([d]) => d >= addDays(today, -60))), seen: any ? { ...hub.seen, health: now } : hub.seen }, 'Updated');
    }
    case 'calendar': return done({ calls: a.calls, reminders: a.reminders, birthdays: a.birthdays, seen: { ...hub.seen, calendar: now } }, 'Updated');
    case 'work': {
      const work = { ...hub.work };
      if (a.due === null) { delete work[a.id]; return done({ work }, 'Removed'); }
      work[a.id] = { name: a.name, noun: a.noun, open: a.due.length, overdue: a.due.filter((d) => d && d < today).length, dueToday: a.due.filter((d) => d === today).length };
      return done({ work, seen: { ...hub.seen, [`work:${a.id}`]: now } }, 'Updated');
    }
    case 'reply': return done({ replies: [...hub.replies, { id: newId(now), who: a.who.trim().slice(0, 40), app: a.app, text: a.text.trim().replace(/\s+/g, ' ').slice(0, 200), at: now }] }, 'Added to replies');
    case 'seen-app': {
      // Opening an app means its messages have been read. What was shared by hand stays until it is ticked off.
      const name = appName(a.app).toLowerCase();
      const replies = hub.replies.filter((r) => !(r.auto && r.app.toLowerCase() === name));
      return replies.length === hub.replies.length ? { hub, said: 'Nothing was waiting there', changed: false } : done({ replies }, `${appName(a.app)} is up to date`);
    }
    case 'ignore-chat': {
      const chat = hub.replies.find((r) => r.id === a.id);
      if (!chat) return { hub, said: 'Not found', changed: false };
      return done({ replies: hub.replies.filter((r) => r !== chat), settings: { ...hub.settings, ignoredChats: [...hub.settings.ignoredChats, chatKey(chat.app, chat.who)] } }, `${chat.who} won’t show here again`);
    }
    case 'air': return done({ air: a.air, seen: { ...hub.seen, air: now } }, 'Updated');
    case 'mail': {
      const mail = { ...hub.mail };
      if (a.waiting === null) delete mail[a.account]; else mail[a.account] = a.waiting;
      return done({ mail, seen: { ...hub.seen, [`mail:${a.account}`]: now } }, 'Updated');
    }
    case 'settings': return done({ settings: { ...hub.settings, ...a.settings } }, 'Saved');
  }
}

export function takePrices(hub: Hub, kind: 'amfi' | 'nse' | 'bse', file: string, now: number): Outcome {
  const funds = new Set(hub.holdings.filter((h) => h.kind === 'fund').map((h) => h.isin));
  const stocks = hub.holdings.filter((h) => h.kind === 'stock');
  const found = kind === 'amfi' ? fundPrices(file, funds) : kind === 'nse' ? nsePrices(file, new Map(stocks.map((s) => [s.symbol, s.isin]))) : bsePrices(file, new Set(stocks.map((s) => s.isin)));
  const prices = { ...hub.prices };
  for (const p of found) {
    const before = prices[p.isin];
    if (before && before.day > p.day) continue;
    prices[p.isin] = { day: p.day, price: p.price, previous: p.previous ?? (before ? (before.day < p.day ? before.price : before.previous) : null) };
  }
  return { hub: { ...hub, prices, seen: found.length ? { ...hub.seen, prices: now } : hub.seen }, said: `${found.length}`, changed: found.length > 0 };
}

/** Finds holdings in the rows of a broker's file, whatever order its columns are in. */
export function readHoldings(sheets: { name: string; rows: string[][] }[]): Holding[] {
  const found = new Map<string, Holding>();
  const number = (s: string | undefined) => Number((s ?? '').replace(/[₹,\s]/g, ''));
  for (const sheet of sheets) {
    const top = sheet.rows.findIndex((r) => r.some((c) => /^isin/i.test(c.trim())));
    if (top < 0) continue;
    const head = sheet.rows[top]!.map((c) => c.trim().toLowerCase());
    const col = (...tests: RegExp[]) => { for (const t of tests) { const i = head.findIndex((h) => t.test(h)); if (i >= 0) return i; } return -1; };
    const isinAt = col(/^isin/); const nameAt = col(/^(symbol|scheme|instrument$|trading ?symbol|stock|fund|name)/); const avgAt = col(/average|avg|buy price|purchase nav/);
    const typeAt = col(/instrument type|scheme type|category/);
    const whole = head.flatMap((h, i) => (/quantity available|quantity pledged|qty\.? ?available|pledged qty/.test(h) ? [i] : []));
    const quantityAt = whole.length ? whole : [col(/^(qty|quantity|units|balance)/)].filter((i) => i >= 0);
    if (!quantityAt.length) continue;
    const isFundSheet = /mutual|fund|\bmf\b/i.test(sheet.name) || (typeAt >= 0 && /fund|equity|debt|hybrid/i.test(sheet.rows[top + 1]?.[typeAt] ?? ''));
    for (const row of sheet.rows.slice(top + 1)) {
      const isin = (row[isinAt] ?? '').trim().toUpperCase();
      if (!/^IN[A-Z0-9]{10}$/.test(isin) || found.has(isin)) continue;
      const quantity = quantityAt.reduce((sum, i) => sum + (number(row[i]) || 0), 0);
      if (!(quantity > 0)) continue;
      const name = (row[nameAt] ?? isin).trim();
      const kind = isFundSheet || (isin.startsWith('INF') && /fund|plan|growth/i.test(name)) ? 'fund' as const : 'stock' as const;
      const average = avgAt >= 0 ? number(row[avgAt]) : NaN;
      found.set(isin, { isin, kind, symbol: kind === 'stock' ? name.toUpperCase().replace(/-(EQ|BE|SM|ST)$/, '') : '', name, quantity, average: average > 0 ? average : null });
    }
  }
  return [...found.values()];
}

/** How long payments, meals and health stay in the file that everything reads. No screen looks back further than 45 days. */
const KEEP = 62 * DAY;
/** Keeps the file small, because a widget has little memory. What is too old to show moves to the history, one line each. */
export function tidy(hub: Hub, now: number, tz: string): { hub: Hub; old: string[] } {
  const today = dayAt(now, tz);
  const since = now - KEEP;
  const oldDays = Object.entries(hub.health).filter(([day]) => day < dayAt(since, tz));
  const old = [...hub.payments.filter((p) => p.at <= since).map((payment) => ({ payment })), ...hub.meals.filter((m) => m.at <= since).map((meal) => ({ meal })), ...oldDays.map(([day, { steps, sleep, energy, exercise }]) => ({ health: { day, steps, sleep, energy, exercise } }))];
  return { old: old.map((row) => JSON.stringify(row)), hub: { ...hub,
    payments: hub.payments.filter((p) => p.at > since), meals: hub.meals.filter((m) => m.at > since),
    health: oldDays.length ? Object.fromEntries(Object.entries(hub.health).filter(([day]) => day >= dayAt(since, tz))) : hub.health,
    tasks: hub.tasks.filter((t) => !t.doneAt || t.doneAt > now - 12 * HOUR), bills: hub.bills.filter((b) => b.dueOn >= addDays(today, -40)),
    trips: hub.trips.filter((t) => t.day >= addDays(today, -1)), replies: hub.replies.filter((r) => !r.auto || r.at > now - 2 * DAY) } };
}
