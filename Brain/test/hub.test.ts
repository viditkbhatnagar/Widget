import { describe, expect, it } from 'vitest';
import * as brain from '../src/brain.ts';
import { act, emptyHub, readHoldings, readUnits, takeMessage, takePrices, tidy, type Hub, type PaymentRow } from '../src/hub.ts';
import { estimateFood } from '../src/food.ts';
import { look, nextMonthly } from '../src/look.ts';
import { sampleHub } from '../src/sample.ts';
import { at } from '../src/time.ts';
import { readTrip } from '../src/trips.ts';

const tz = 'Asia/Kolkata';
const T = (day: string, time: string) => at(day, time, tz);
const day = '2026-12-24'; // a Thursday
const now = T(day, '10:00');
const sms = (hub: Hub, text: string, when = now) => takeMessage(hub, text, when, tz);
const top = (hub: Hub, when = now) => look(hub, when, tz).signals[0];
const call = (title: string, from: string, to: string, people: string[] = [], d = day) => ({ title, start: T(d, from), end: T(d, to), calendar: 'Work', people });
const calendar = (hub: Hub, calls: ReturnType<typeof call>[], extra = {}) => act(hub, { do: 'calendar', calls, reminders: [], birthdays: [], ...extra }, now, tz).hub;

describe('food', () => {
  const kcal = (what: string) => estimateFood(what)?.kcal;
  it('adds up what was named, in the amounts that were named', () => {
    expect(estimateFood('2 rotis, dal and a bowl of curd')).toEqual({ kcal: 490, protein: 21, complete: true });
    expect(kcal('rajma chawal')).toBe(470); expect(kcal('3 idlis with sambar and chutney')).toBe(400); expect(kcal('half plate chole bhature')).toBe(300);
  });
  it('counts a filled dish once', () => { expect(kcal('paneer roll')).toBe(380); expect(kcal('2 chicken sandwiches')).toBe(600); expect(kcal('veg fried rice')).toBe(350); expect(kcal('black coffee')).toBe(10); });
  it('says when there is something it doesn’t know', () => {
    for (const what of ['2 samosas and masala chai', 'poha', 'egg curry with 2 parathas', 'dal chawal', '1 glass buttermilk']) expect(estimateFood(what)?.complete, what).toBe(true);
    for (const what of ['ramen bowl with chicken', 'dal and quinoa', 'avocado toast']) expect(estimateFood(what)?.complete, what).toBe(false);
    expect(estimateFood('tiramisu')).toBeNull(); expect(brain.knowsMeal('tiramisu')).toBe('false'); expect(brain.knowsMeal('2 idlis')).toBe('true');
  });
});

describe('a widget’s next hours', () => {
  it('changes when a call starts and ends, and when the day turns', () => {
    const hub = calendar(emptyHub(), [call('Planning', '16:00', '16:45'), call('Too late', '23:30', '23:50')]);
    const times = brain.turns(hub, T(day, '15:10'), tz);
    expect(times[0]).toBe(T(day, '15:10'));
    expect(times).toContain(T(day, '16:00')); expect(times).toContain(T(day, '16:45')); expect(times).not.toContain(T(day, '23:30'));
    expect(times).toEqual([...times].sort((a, b) => a - b)); expect(times.length).toBeLessThanOrEqual(18);
    expect(brain.turns(hub, T(day, '21:00'), tz)).toContain(T('2026-12-25', '00:00'));
    const line = JSON.parse(brain.timeline(JSON.stringify(hub), T(day, '15:10'), tz)) as { at: number; screen: { middle: { big: string; small: string } } }[];
    expect(line[0]!.screen.middle).toEqual({ big: '4 pm', small: 'Planning' });
    expect(line.find((x) => x.at === T(day, '16:00'))!.screen.middle).toEqual({ big: '4:45 pm', small: 'Planning ends' });
  });
});

describe('a long history', () => {
  const DAY = 86_400_000;
  const row = (n: number): PaymentRow => ({ id: `p${n}`, at: now - n * DAY, out: true, amount: 10_000 + n, currency: 'INR', merchant: 'Swiggy', category: 'food_order', nature: 'spend', how: 'upi', account: '1234', bank: 'HDFC Bank' });
  const hub: Hub = { ...emptyHub(), payments: Array.from({ length: 200 }, (_, n) => row(199 - n)), health: { '2026-12-24': { steps: 900 }, '2026-01-02': { steps: 4000, sleep: 400 } } };
  it('moves what is too old to show out of the file, and loses none of it', () => {
    const kept = tidy(hub, now, tz);
    expect(kept.hub.payments).toHaveLength(62);
    expect(kept.old).toHaveLength(200 - 62 + 1);
    expect(kept.old.map((l) => JSON.parse(l)).filter((x) => x.payment).map((x) => x.payment.id).sort()).toEqual(hub.payments.slice(0, 138).map((p) => p.id).sort());
    expect(Object.keys(kept.hub.health)).toEqual(['2026-12-24']);
    expect(tidy(kept.hub, now, tz).old).toEqual([]);
  });
  it('shows the same before and after', () => {
    const { counts: a, ...before } = look(hub, now, tz); const { counts: b, ...after } = look(tidy(hub, now, tz).hub, now, tz);
    expect(after).toEqual(before);
    expect([a.payments, b.payments]).toEqual([200, 62]);
  });
  it('hands the old rows to the app once, as lines', () => {
    const answer = JSON.parse(brain.action(JSON.stringify(hub), JSON.stringify({ do: 'task', title: 'Post the parcel' }), now, tz));
    expect(answer.old.trim().split('\n')).toHaveLength(139);
    expect(JSON.parse(brain.action(answer.hub, JSON.stringify({ do: 'task', title: 'Call home' }), now, tz)).old).toBeNull();
  });
});

describe('messages', () => {
  const blinkit = 'Sent Rs.240.00 From HDFC Bank A/C *1234 To BLINKIT On 24/12/26 Ref 700000000001';
  it('adds a payment once, even if the message arrives twice', () => {
    const one = sms(emptyHub(), blinkit);
    expect(one.said).toBe('Added Blinkit');
    expect(sms(one.hub, blinkit)).toMatchObject({ changed: false, said: 'Already added' });
    expect(look(one.hub, now, tz).money.today).toBe('₹240');
  });
  it('keeps nothing from the message itself', () => {
    expect(JSON.stringify(sms(emptyHub(), blinkit).hub)).not.toMatch(/Ref|700000000001|Sent Rs/);
    expect(sms(emptyHub(), 'OTP 482913 to confirm Rs. 5000 debited from your a/c XX1111.')).toMatchObject({ changed: false });
  });
  it('counts a refund, and leaves out SIPs, card bills and transfers', () => {
    let hub = sms(emptyHub(), 'INR 500.00 spent using ICICI Bank Card XX5678 on 24-Dec-26 on SWIGGY. Avl Limit: INR 1,000.00.').hub;
    hub = sms(hub, 'Dear Customer, refund of INR 200 from Swiggy has been credited to your IndusInd Bank Credit Card XX9753 on 24-Dec-26').hub;
    hub = sms(hub, 'UPDATE: INR 5,000.00 debited from HDFC Bank XX1234 on 24-DEC-26. Info: ACH D- INDIAN CLEARING CORP-0000.').hub;
    hub = sms(hub, 'Sent Rs.12000.00 From HDFC Bank A/C *1234 To CRED Club On 24/12/26 Ref 700000000007').hub;
    expect(look(hub, now, tz).money.today).toBe('₹300');
    expect(hub.payments).toHaveLength(4);
  });
  it('marks a card bill as paid when the payment goes through', () => {
    let hub = sms(emptyHub(), 'Payment of INR 12450 on HDFC Bank Credit Card xx4321 is due on 26-12-26. Min due: INR 620.').hub;
    expect(top(hub)?.text).toBe('Your HDFC card bill of ₹12,450 is due on Saturday.');
    hub = sms(hub, 'Sent Rs.12450.00 From HDFC Bank A/C *1234 To CRED Club On 24/12/26 Ref 700000000009').hub;
    expect(look(hub, now, tz).signals).toHaveLength(0);
  });
  it('remembers a corrected category', () => {
    let hub = sms(emptyHub(), 'Sent Rs.90.00 From HDFC Bank A/C *1234 To SHARMA STORE On 24/12/26 Ref 700000000011').hub;
    hub = act(hub, { do: 'recategorise', id: hub.payments[0]!.id, category: 'groceries' }, now, tz).hub;
    hub = sms(hub, 'Sent Rs.60.00 From HDFC Bank A/C *1234 To SHARMA STORE On 24/12/26 Ref 700000000012').hub;
    expect(hub.payments.map((p) => p.category)).toEqual(['groceries', 'groceries']);
  });
});

describe('investments', () => {
  const holdings = [{ isin: 'INF000A00001', kind: 'fund' as const, symbol: '', name: 'EXAMPLE MID CAP FUND - DIRECT PLAN', quantity: 100, average: 200 }, { isin: 'INE000A00001', kind: 'stock' as const, symbol: 'EXAMPLEBK', name: 'EXAMPLEBK', quantity: 10, average: 1000 }];
  const start = act(emptyHub(), { do: 'holdings', holdings }, now, tz).hub;
  const amfi = 'Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Plan;Option;Net Asset Value;Date\r\n\r\nExample Mutual Fund\r\n1;INF000A00001;-;Example Mid Cap Fund;Direct Plan;Growth Option;224.6030;23-Dec-2026\r\n2;INF000Z00009;-;Other;Direct;Growth;10.0;23-Dec-2026';
  const nse = 'SYMBOL, SERIES, DATE1, PREV_CLOSE, OPEN_PRICE, HIGH_PRICE, LOW_PRICE, LAST_PRICE, CLOSE_PRICE, AVG_PRICE\nEXAMPLEBK, EQ, 24-Dec-2026, 1100.00, 1101, 1120, 1099, 1110, 1111.00, 1105';
  it('reads both daily price files, by column name', () => {
    const hub = takePrices(takePrices(start, 'amfi', amfi, now).hub, 'nse', nse, now).hub;
    const i = look(hub, now, tz).investments!;
    expect(i.value).toBe('₹33,570');
    expect(i.gain).toBe('+₹3,570 overall');
    expect(i.percent).toBe('+1.0%');
  });
  it('works out a fund’s daily move from yesterday’s price', () => {
    const one = takePrices(start, 'amfi', amfi, now).hub;
    const two = takePrices(one, 'amfi', amfi.replaceAll('224.6030', '226.8490').replaceAll('23-Dec', '24-Dec'), now).hub;
    expect(two.prices.INF000A00001).toEqual({ day: '2026-12-24', price: 226.849, previous: 224.603 });
  });
  it('adds units when a SIP goes through, once', () => {
    const text = 'Your SIP Purchase in Folio 00000000/00 under Example Mid Cap Fund-DG for Rs. 7,000.00 has been processed at the NAV of 224.603 for 31.166 units and 24-Dec-2026.';
    expect(readUnits(text)).toEqual({ fund: 'Example Mid Cap Fund-DG', amount: 700000, nav: 224.603, units: 31.166 });
    const once = sms(takePrices(start, 'amfi', amfi, now).hub, text);
    expect(once.hub.holdings[0]!.quantity).toBe(131.166);
    expect(sms(once.hub, text).changed).toBe(false);
  });
  it('reads Zerodha’s holdings file, stocks and funds', () => {
    const found = readHoldings([
      { name: 'Equity', rows: [[], ['Client ID', 'AB1234'], ['', 'Symbol', 'ISIN', 'Sector', 'Quantity Available', 'Quantity Discrepant', 'Quantity Long Term', 'Quantity Pledged (Margin)', 'Quantity Pledged (Loan)', 'Average Price', 'Previous Closing Price'], ['', 'EXAMPLEBK', 'INE000A00001', 'BANKS', '8', '0', '8', '2', '0', '1000.5', '1111'], ['', 'NIFTYEX', 'INF000E00001', 'ETF', '50', '0', '50', '0', '0', '220', '240']] },
      { name: 'Mutual Funds', rows: [['', 'Symbol', 'ISIN', 'Instrument Type', 'Quantity Available', 'Quantity Discrepant', 'Quantity Pledged (Margin)', 'Quantity Pledged (Loan)', 'Average Price'], ['', 'EXAMPLE MID CAP FUND - DIRECT PLAN', 'INF000A00001', 'Equity Schemes', '100.125', '0', '0', '0', '1,200.50'], ['', 'Total', '', '', '']] },
    ]);
    expect(found).toEqual([
      { isin: 'INE000A00001', kind: 'stock', symbol: 'EXAMPLEBK', name: 'EXAMPLEBK', quantity: 10, average: 1000.5 },
      { isin: 'INF000E00001', kind: 'stock', symbol: 'NIFTYEX', name: 'NIFTYEX', quantity: 50, average: 220 },
      { isin: 'INF000A00001', kind: 'fund', symbol: '', name: 'EXAMPLE MID CAP FUND - DIRECT PLAN', quantity: 100.125, average: 1200.5 }]);
  });
  it('finds the next SIP date', () => {
    expect(nextMonthly(5, '2026-12-24')).toBe('2027-01-05');
    expect(nextMonthly(31, '2027-02-10')).toBe('2027-02-28');
    expect(nextMonthly(24, '2026-12-24')).toBe('2026-12-24');
  });
});

describe('trips', () => {
  it('reads a train booking', () => {
    expect(readTrip('PNR:2400000001,TRN:12952,DOJ:30-12-26,3A,NDLS-MMCT,DP:16:55,PASSENGER+0,B4 32', now, tz)).toMatchObject({ kind: 'train', title: 'Train 12952, NDLS to MMCT', day: '2026-12-30', start: T('2026-12-30', '16:55') });
  });
  it('reads a flight booking', () => {
    expect(readTrip('Your IndiGo booking is confirmed. PNR: X1Y2Z3, 6E 2134 DEL-PNQ on 28 Dec 26 at 07:40 hrs.', now, tz)).toMatchObject({ kind: 'flight', title: 'IndiGo, DEL to PNQ', day: '2026-12-28', start: T('2026-12-28', '07:40') });
  });
  it('ignores a cancelled one', () => expect(readTrip('PNR 2400000001 is cancelled. Refund of Rs 900 in 5 days.', now, tz)).toBeNull());
});

describe('how things connect', () => {
  it('sleep and calendar', () => {
    let hub = calendar(emptyHub(), [call('A', '10:30', '10:45'), call('B', '11:30', '12:15'), call('C', '13:00', '13:45')]);
    hub = act(hub, { do: 'health', days: { [day]: { sleep: 320, steps: 900 } } }, now, tz).hub;
    expect(top(hub)).toMatchObject({ id: 'short-night', roots: ['sleep', 'calendar'], text: 'You slept 5 h 20 min and have three calls ahead. Keep the hard work for 1:45 pm, when you have 5 hours free.' });
  });
  it('an unanswered message and the next meeting', () => {
    let hub = calendar(emptyHub(), [call('Planning', '17:00', '17:45', ['anita.rao@example.com'])]);
    hub = act(hub, { do: 'reply', who: 'Anita Rao', app: 'WhatsApp', text: 'Numbers?' }, now, tz).hub;
    expect(top(hub)?.text).toBe('Reply to Anita Rao on WhatsApp before “Planning” at 5 pm.');
  });
  it('a bill and SIPs on the same day', () => {
    let hub = sms(emptyHub(), 'Payment of INR 12450 on HDFC Bank Credit Card xx4321 is due on 05-01-27. Min due: INR 620.').hub;
    hub = act(act(hub, { do: 'sip', name: 'Fund A', amount: 5000, day: 5 }, now, tz).hub, { do: 'sip', name: 'Fund B', amount: 3000, day: 5 }, now, tz).hub;
    expect(top(hub)?.text).toBe('Your HDFC card bill and two SIPs go out together on 5 Jan: ₹20,450 in all.');
  });
  it('overdue work and free time', () => {
    const hub = act(calendar(emptyHub(), [call('A', '10:30', '11:00')]), { do: 'work', id: 'jira', name: 'Jira', noun: 'issue', due: ['2026-12-18', '2026-12-04', null] }, now, tz).hub;
    expect(top(hub)?.text).toBe('Two Jira issues are overdue. You’re free from 11 am to 7 pm.');
  });
  it('a train and a call that clash', () => {
    const later = T('2026-12-30', '09:00');
    const hub = sms(calendar(emptyHub(), [call('Review', '16:00', '16:30', [], '2026-12-30')]), 'PNR:2400000001,TRN:12952,DOJ:30-12-26,3A,NDLS-MMCT,DP:16:55').hub;
    expect(top(hub, later)?.text).toBe('Train 12952, NDLS to MMCT leaves today at 4:55 pm. “Review” at 4 pm clashes with it.');
  });
  it('steps and air quality', () => {
    const days = Object.fromEntries([1, 2, 3, 4].map((n) => [`2026-12-${24 - n}`, { steps: 9000 }]));
    let hub = act(emptyHub(), { do: 'health', days: { ...days, [day]: { steps: 1200, sleep: 460 } } }, now, tz).hub;
    const four = T(day, '16:00');
    expect(top(hub, four)?.text).toBe('Fewer steps than usual so far. You’re free now if you want a walk.');
    hub = act(hub, { do: 'air', air: { aqi: 212, temp: 18, feels: 17, rainFrom: null, place: 'X', at: four } }, four, tz).hub;
    expect(top(hub, four)?.text).toContain('AQI of 212, so walk indoors');
  });
  it('the same payment twice', () => {
    let hub = sms(emptyHub(), 'Spent INR 420 Axis Bank Card no. XX1357 24-12-26 09:10:00 IST SWIGGY Avl Limit: INR 1000').hub;
    hub = sms(hub, 'Spent INR 420 Axis Bank Card no. XX1357 24-12-26 09:16:00 IST SWIGGY Avl Limit: INR 580').hub;
    expect(top(hub)?.text).toBe('Swiggy took ₹420 twice, 6 minutes apart. Check that it isn’t a mistake.');
  });
  it('a locked phone can’t wipe the day’s steps', () => {
    let hub = act(emptyHub(), { do: 'health', days: { [day]: { steps: 4200, sleep: 410 } } }, now, tz).hub;
    hub = act(hub, { do: 'health', days: { [day]: { steps: 0 } } }, now, tz).hub;
    expect(hub.health[day]).toMatchObject({ steps: 4200, sleep: 410 });
  });
  it('a rule can be switched off', () => {
    let hub = act(emptyHub(), { do: 'reply', who: 'Ravi', app: 'Teams', text: 'Hi' }, now - 5 * 3_600_000, tz).hub;
    expect(top(hub)?.id).toBe('waiting');
    hub = act(hub, { do: 'settings', settings: { off: ['waiting'] } }, now, tz).hub;
    expect(top(hub)).toBeUndefined();
  });
});

describe('meals', () => {
  it('estimates common food when the phone’s model isn’t available', () => {
    expect(act(emptyHub(), { do: 'meal', what: '2 roti, dal and curd' }, now, tz).said).toBe('Logged 2 roti, dal and curd, about 490 kcal');
    expect(act(emptyHub(), { do: 'meal', what: 'something new' }, now, tz).said).toBe('Logged Something new');
  });
});

it('works at every hour of the day, with nothing in it and with a full sample', () => {
  for (let h = 0; h < 24; h++) for (const hub of [emptyHub(), sampleHub(T(day, `${String(h).padStart(2, '0')}:20`), tz)]) {
    const s = look(hub, T(day, `${String(h).padStart(2, '0')}:20`), tz);
    expect(s.tiles).toHaveLength(6);
    expect(JSON.stringify(s)).not.toMatch(/undefined|NaN|\[object/);
    for (const x of s.signals) { expect(x.text.length, x.text).toBeLessThan(170); expect(x.lead.length, x.lead).toBeLessThan(96); }
    for (const x of s.tiles) expect(x.figure.length, x.figure).toBeLessThan(11);
  }
});
