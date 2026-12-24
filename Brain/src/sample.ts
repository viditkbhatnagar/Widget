import { act, emptyHub, type Hub, type PaymentRow } from './hub.ts';
import type { Category } from './sms/merchants.ts';
import { addDays, at, HOUR, local, monday } from './time.ts';

/** An invented person's day, for trying the app and for its screenshots. */
export function sampleHub(now: number, tz: string): Hub {
  const today = local(now, tz).day;
  const pay = (day: string, time: string, merchant: string, amount: number, category: Category, extra: Partial<PaymentRow> = {}): PaymentRow =>
    ({ id: `${day}${time}${merchant}`, at: at(day, time, tz), out: true, amount: amount * 100, currency: 'INR', merchant, category, nature: 'spend', how: 'upi', account: '1234', bank: 'HDFC Bank', ...extra });
  const usual: [number, string, string, number, Category][] = [
    [0, '09:10', 'Rapido', 84, 'transport'], [0, '20:15', 'Blinkit', 412, 'groceries'], [1, '13:20', 'Corner Cafe', 220, 'eating_out'], [1, '21:05', 'Swiggy', 348, 'food_order'],
    [2, '10:02', 'Uber', 236, 'transport'], [2, '19:40', 'Zepto', 265, 'groceries'], [3, '20:50', 'Zomato', 429, 'food_order'], [4, '18:30', 'Myntra', 1299, 'shopping'], [5, '12:15', 'DMart', 1840, 'groceries'], [6, '19:20', 'BookMyShow', 640, 'fun'],
  ];
  const payments: PaymentRow[] = [];
  for (const back of [28, 21, 14, 7, 0]) for (const [n, time, who, amount, category] of usual) {
    const day = addDays(monday(today), n - back);
    if (at(day, time, tz) < now) payments.push(pay(day, time, who, amount + (back % 9), category));
  }
  payments.push(pay(addDays(today, -1), '20:41', 'Swiggy', 512, 'food_order', { how: 'card', account: '5678', bank: 'ICICI Bank' }), pay(addDays(today, -2), '21:12', 'Swiggy', 389, 'food_order'), pay(addDays(today, -1), '18:05', 'Decathlon', 4299, 'shopping', { how: 'card', account: '5678', bank: 'ICICI Bank' }));
  payments.push(pay(addDays(today, -3), '08:00', 'Indian Clearing Corp', 5000, 'other', { nature: 'investment', how: 'autopay' }));
  if (at(today, '08:48', tz) < now) payments.push(pay(today, '08:48', 'Rapido', 96, 'transport'), pay(today, '09:22', 'Corner Cafe', 144, 'eating_out'));

  let hub: Hub = { ...emptyHub(), payments: payments.sort((a, b) => a.at - b.at) };
  const run = (a: Parameters<typeof act>[1]) => { hub = act(hub, a, now, tz).hub; };
  const t = (time: string, day = today) => at(day, time, tz);
  run({ do: 'calendar', reminders: [{ title: 'Renew car insurance', due: t('18:00', addDays(today, 1)) }], birthdays: [{ name: 'Meera', day: addDays(today, 1) }], calls: [
    { title: 'Team stand-up', start: t('10:30'), end: t('10:45'), calendar: 'Work', people: ['ravi.k@example.com'] }, { title: 'Design review', start: t('11:30'), end: t('12:15'), calendar: 'Work', people: ['anita.rao@example.com', 'ravi.k@example.com'] },
    { title: 'Client call', start: t('13:00'), end: t('13:45'), calendar: 'Work', people: ['sam@client.example'] }, { title: 'Planning', start: t('17:00'), end: t('17:45'), calendar: 'Office', people: ['anita.rao@example.com'] },
    { title: 'Team stand-up', start: t('10:30', addDays(today, 1)), end: t('10:45', addDays(today, 1)), calendar: 'Work', people: [] }, { title: 'Dentist', start: t('16:00', addDays(today, 1)), end: t('16:30', addDays(today, 1)), calendar: 'Home', people: [] }] });
  const nights: [string, string, number][] = [['23:30', '07:05', 455], ['23:50', '07:10', 430], ['00:10', '07:00', 400], ['23:20', '07:00', 450], ['23:40', '07:15', 445], ['00:05', '07:20', 425], ['01:25', '06:45', 312]];
  run({ do: 'health', days: Object.fromEntries(nights.map(([bed, wake, sleep], i) => {
    const day = addDays(today, i - 6);
    const from = at(bed.startsWith('2') ? addDays(day, -1) : day, bed, tz);
    return [day, { steps: [7820, 9140, 6350, 8800, 10240, 7410, Math.max(400, Math.round(((now - t('07:00')) / HOUR) * 610))][i], sleep, night: [[from, at(day, wake, tz)] as [number, number]] }];
  })) });
  run({ do: 'work', id: 'jira', name: 'Jira', noun: 'issue', due: [addDays(today, -4), addDays(today, -2), today, addDays(today, 5), null, null, null] });
  run({ do: 'work', id: 'gitlab', name: 'GitLab', noun: 'review', due: [null, null] });
  hub.replies = [{ id: 'r1', who: 'Anita Rao', app: 'WhatsApp', text: 'Can you share the final numbers before planning?', at: now - 4 * HOUR },
    { id: 'r2', who: 'Ravi Kumar', app: 'Teams', text: '', at: now - 50 * 60_000, auto: { count: 2, asks: true, missedCall: false } }];
  run({ do: 'meal', what: '2 idli and sambar', at: Math.min(now, t('08:15')) });
  if (now > t('13:50')) run({ do: 'meal', what: '2 roti, dal and curd', at: t('13:50') });
  const due = local(now, tz).day;
  const nextFifth = Number(due.slice(8)) <= 5 ? `${due.slice(0, 8)}05` : (() => { const n = new Date(`${due.slice(0, 8)}01T00:00:00Z`); n.setUTCMonth(n.getUTCMonth() + 1); return `${n.toISOString().slice(0, 8)}05`; })();
  hub.bills = [{ id: 'b1', kind: 'card_bill', title: 'HDFC card bill', amount: 1_245_000, dueOn: nextFifth, paid: false }, { id: 'b2', kind: 'autopay', title: 'Netflix', amount: 64_900, dueOn: addDays(today, 4), paid: false }];
  hub.sips = [{ id: 's1', name: 'Nifty index fund', amount: 500_000, day: 5 }, { id: 's2', name: 'Flexi cap fund', amount: 300_000, day: 5 }];
  hub.holdings = [
    { isin: 'INF000A00001', kind: 'fund', symbol: '', name: 'Nifty Index Fund, Direct Growth', quantity: 842.615, average: 198.4 }, { isin: 'INF000B00001', kind: 'fund', symbol: '', name: 'Flexi Cap Fund, Direct Growth', quantity: 1204.33, average: 71.2 },
    { isin: 'INE000A00001', kind: 'stock', symbol: 'SAMPLEBANK', name: 'SAMPLEBANK', quantity: 24, average: 1480 }, { isin: 'INE000B00001', kind: 'stock', symbol: 'SAMPLETECH', name: 'SAMPLETECH', quantity: 10, average: 3320 }];
  const last = addDays(today, -1);
  hub.prices = { INF000A00001: { day: last, price: 238.88, previous: 237.31 }, INF000B00001: { day: last, price: 86.42, previous: 86.01 }, INE000A00001: { day: last, price: 1712.5, previous: 1698.2 }, INE000B00001: { day: last, price: 3188, previous: 3204.5 } };
  hub.trips = [{ kind: 'train', title: 'Train 12952, NDLS to MMCT', day: addDays(today, 6), start: at(addDays(today, 6), '16:55', tz), code: '2400000001' }];
  hub.air = { aqi: 168, temp: 19, feels: 18, rainFrom: null, place: 'Sample City', at: now };
  hub.seen = { bank: now - 40 * 60_000, health: now - 5 * 60_000, calendar: now - 5 * 60_000, holdings: now - 72 * HOUR, prices: now - 14 * HOUR, 'work:jira': now - 25 * 60_000, 'work:gitlab': now - 25 * 60_000, air: now, 'app:WhatsApp': now - 12 * 60_000, 'app:Teams': now - 50 * 60_000 };
  return hub;
}
