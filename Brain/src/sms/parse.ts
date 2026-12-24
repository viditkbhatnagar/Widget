import { at as instant, DAY, local } from '../time.ts';
import { classify, type Category, type Nature } from './merchants.ts';

export type Ignored = { type: 'ignored'; why: 'code' | 'offer' | 'not_done' | 'request' | 'balance' | 'notice' | 'not_money' };
export type Payment = {
  type: 'payment';
  direction: 'out' | 'in';
  /** In the currency's smallest unit: paise for INR. */
  amount: number;
  currency: string;
  merchant: string;
  category: Category;
  nature: Nature;
  instrument: 'upi' | 'card' | 'atm' | 'autopay' | 'bank';
  account: string | null;
  bank: string | null;
  at: number;
  reference: string | null;
};
export type Upcoming = {
  type: 'upcoming';
  kind: 'card_bill' | 'bill' | 'autopay';
  title: string;
  amount: number;
  dueOn: string;
  account: string | null;
};
export type Reading = Ignored | Payment | Upcoming;

export interface Context { now: number; tz: string; ownAccounts?: string[]; ownNames?: string[] }

const CURRENCY = 'rs\\.?|inr\\.?|₹|usd|eur|gbp|aed|sgd|aud|cad|chf|jpy|thb|myr|lkr|npr|sar|qar|omr|kwd|bhd|hkd';
const MONEY = new RegExp(`(?<![a-z])(${CURRENCY})\\s*:?\\s*(\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)`, 'gi');
/** Words in front of a figure that say it is a limit or a balance, not the payment. */
const NOT_THE_PAYMENT = /(?:av[bl]+|avail\w*|bal\w*|limit|lmt|min\.?(?:imum)?(?: amt| amount)?(?: due)?|outstanding|above|up ?to|value)\s*(?:is|of|:|amt|limit|bal\w*|-)*\s*:?\s*$/i;

const BANKS: [RegExp, string][] = [
  [/hdfc/i, 'HDFC Bank'], [/icici/i, 'ICICI Bank'], [/sbi ?card|sbicard|sbi credit card/i, 'SBI Card'], [/\bsbi\b|state bank/i, 'SBI'],
  [/axis/i, 'Axis Bank'], [/indusind/i, 'IndusInd Bank'], [/kotak/i, 'Kotak'], [/idfc/i, 'IDFC FIRST'], [/niyo|\bdcb\b/i, 'Niyo'], [/\byes bank/i, 'Yes Bank'],
];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

interface FoundDate { day: string; clock: string | null; index: number }

function dates(text: string): FoundDate[] {
  const found: FoundDate[] = [];
  const add = (y: number, m: number, d: number, h: string | undefined, min: string | undefined, half: string | undefined, index: number) => {
    const year = y < 100 ? 2000 + y : y;
    if (m < 1 || m > 12 || d < 1 || d > 31) return;
    const day = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (new Date(`${day}T00:00:00Z`).getUTCDate() !== d) return;
    let hour = h === undefined ? null : Number(h);
    if (hour !== null && half) hour = (hour % 12) + (half.toLowerCase() === 'pm' ? 12 : 0);
    if (hour !== null && hour > 23) hour = null;
    found.push({ day, clock: hour === null ? null : `${String(hour).padStart(2, '0')}:${min}`, index });
  };
  const time = String.raw`(?:[\s:,]*(?:at\s*)?(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?)?`;
  for (const m of text.matchAll(new RegExp(String.raw`(?<!\d)(20\d{2})-(\d{2})-(\d{2})${time}`, 'gi')))
    add(Number(m[1]), Number(m[2]), Number(m[3]), m[4], m[5], m[6], m.index);
  for (const m of text.matchAll(new RegExp(String.raw`(?<!\d)(\d{1,2})[-/ ]?(${MONTHS.join('|')})[a-z]*[-/ ,]*(20\d{2}|\d{2})(?!\d)${time}`, 'gi')))
    add(Number(m[3]), MONTHS.indexOf(m[2]!.toLowerCase()) + 1, Number(m[1]), m[4], m[5], m[6], m.index);
  for (const m of text.matchAll(new RegExp(String.raw`(?<![\d-])(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})(?!\d)${time}`, 'gi')))
    add(Number(m[3]), Number(m[2]), Number(m[1]), m[4], m[5], m[6], m.index);
  return found.sort((a, b) => a.index - b.index);
}

function amountIn(text: string): { amount: number; currency: string } | null {
  for (const m of text.matchAll(MONEY)) {
    if (NOT_THE_PAYMENT.test(text.slice(Math.max(0, m.index - 28), m.index))) continue;
    const value = Number(m[2]!.replaceAll(',', ''));
    if (!(value > 0)) continue;
    const code = m[1]!.toUpperCase().replace('.', '');
    return { amount: Math.round(value * 100), currency: code === 'RS' || code === '₹' ? 'INR' : code };
  }
  const bare = /\b(?:debited|credited) by (\d[\d,]*(?:\.\d+)?)/i.exec(text);
  return bare ? { amount: Math.round(Number(bare[1]!.replaceAll(',', '')) * 100), currency: 'INR' } : null;
}

const ACCOUNT = /(?:a\/c|acct?|account|card)\b\.?(?:\s*(?:no\b\.?|number|ending(?: with| in)?|is))?[\s:*x.]*?((?:\d{2,}[x*]+)?\d{3,})\b/gi;
function accounts(text: string): string[] {
  // "SMS BLOCK 1234 to ..." repeats a card number, so it is left out.
  return [...text.replace(/\bsms block.*$/i, '').matchAll(ACCOUNT)].map((m) => m[1]!.replace(/^.*[x*]/i, '').slice(-4));
}

/** Where the other side's name usually sits, most specific first. */
const NAME_PLACES: RegExp[] = [
  /linked to mobile x+ ?- ?(.+?) ?\(/i,
  /; ?([^;]{2,60}?) credited\b/i,
  /\btrf to (.+?) ref/i,
  /\bdone at (.+?) on \d/i,
  /\bupi\/p2[am]\/\w+\/([^/]+?)(?: not you| ?$|\/| axis)/i,
  /\bcard at (.+?) (?:via upi|on \d)/i,
  /\bat \.*(.+?) on \d{1,4}[-/]?/i,
  /\d{2}-[a-z]{3}-\d{2} (?:on|at) (.+?) ?\. ?(?:avl|avbl|if not|sms|$)/i,
  /\bon ((?!\d)(?:(?!\bcard\b)[^.]){2,40}?) \d{2}-\d{2}-\d{4} \d/i,
  /\bIST(?: at)? (.+?) ?[./]? ?(?:avl|avbl|not you)/i,
  /^spent (?:card|\w{3} [\d.,]+).*?\d{2}:\d{2}:\d{2} (.+?) (?:avl|avbl)/i,
  /\btowards (.+?)(?: for autopay|\. |, | rrn| from a\/c| ref|$)/i,
  /\binfo[:\s-]*(?:(?:ach|nach|bil|inf|nfs|cam|imps|neft|upi)(?:[*/-]| d?- ?))?(.+?)(?:\*? ?\. ?(?:avl|avb|available|the available|to dispute)|$)/i,
  /\bto ([^\s@]+@[a-z]+)/i,
  /\bto (.+?) (?:on \d|via |ref\b|refno|for emi|\(upi)/i,
  /\bat ([^\s@]+@[a-z]+) via/i,
  /\bat (.+?)(?: ref| via|\. ?avl|\. ?not|[.;,] |$)/i,
  /\bfrom ([^\s@]+@[a-z]+)/i,
  /\bfrom (.+?) has been credited/i,
  /\bby ((?!rs|inr)[a-z][\w .&-]{1,30}?)(?: 0+)? on \d/i,
  /ach dr inw pay\/\w+\/(.+?)\.bal/i,
];

function otherSide(text: string): string {
  for (const place of NAME_PLACES) {
    const name = place.exec(text)?.[1]?.trim();
    if (name && !/^(your|receive|a\/c|acct?|account|hdfc bank|icici bank|axis bank|debit card purchase|(?:imps|neft|rtgs|upi)[/ ]\d|\d{1,2}[-/:])/i.test(name) && /[a-z]{2}/i.test(name)) return name;
  }
  return '';
}

const OUT = /\bsent (?:rs|inr|₹)|\bspent\b|\bdebited\b|\bwithdrawn\b|\bcash wdl\b|\b(?:was|has been) made using\b|\bused on\b|\bdeducted\b|\bpaid (?:rs|inr|₹)|\bpayment successful\b|\bdone at\b/i;
const IN = /\bcredited\b|\bdeposited\b|\breceived\b|\brefund(?:ed)?\b|\breversed\b/i;

/** Reads one message. Never returns or keeps the message itself. */
export function readSms(message: string, ctx: Context): Reading {
  // NFKC turns the decorative letters some banks use back into plain ones.
  const text = message.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g, '').replace(/[–—]/g, '-').replace(/[’`]/g, "'").replace(/[\s\u00a0]+/g, ' ').trim();
  const ignored = (why: Ignored['why']): Ignored => ({ type: 'ignored', why });

  if (/\botp\s*(?:is|:|-)?\s*\d{3,8}|\d{4,8}\s+is\s+(?:the |your )?(?:\w+ ){0,3}(?:otp|one[- ]time)|(?:one[- ]time (?:password|pin)|\botp\b|verification code).{0,120}?\b(?:is|:)\s*\d{3,8}\b/i.test(text)) return ignored('code');
  if (/\bconvert\b.{0,140}\bemi\b|\bsmartemi\b|pre-?approved|\bvoucher\b|^(?:get|avail|apply|enjoy|win|earn)\b/i.test(text)) return ignored('offer');
  if (/has requested|collect request|requesting (?:rs|inr|₹)|payment request/i.test(text)) return ignored('request');
  if (/\bnot processed\b(?!.*has been debited)|\bdeclined\b|\bfailed\b|\bunsuccessful\b|\binsufficient\b|could not be|\bis blocked in\b|for transactions above|^auto debit of .* not processed/i.test(text) && !/has been debited with/i.test(text)) return ignored('not_done');
  if (/credited to (?:the )?beneficiary/i.test(text)) return ignored('notice');
  if (/received today for processing/i.test(text)) return ignored('notice');

  const today = local(ctx.now, ctx.tz).day;
  const found = dates(text);
  const money = amountIn(text);
  const accountList = accounts(text);
  const done = OUT.exec(text) ?? IN.exec(text);

  const future = /\bwill be (?:auto-?)?(?:debited|deducted|charged)|\be-?mandate!?/i.test(text) && !/has been debited/i.test(text);
  const owed = /\b(?:is |are )?due (?:on|by)\b|\bpayment due date\b|\btotal (?:amt|amount) due\b|\bbill alert\b/i.test(text);
  if (future || (owed && !/\b(?:debited from|sent rs|deposited in|spent)\b/i.test(text))) {
    const due = found.find((d) => d.day >= today);
    if (!money || !due) return ignored('notice');
    const isCard = !future && /credit card|card ending|\bcard [x*]*\d{4}/i.test(text) && !/\bbill (?:with|for|of)\b/i.test(text);
    const payee =
      /\b(?:for|towards) (.+?) (?:(?:for )?autopay|mandate|id:|umn|will be|from a\/c)/i.exec(text)?.[1] ??
      /\btowards (.+?)(?: for |\.|,|$)/i.exec(text)?.[1] ??
      /\bnew (.+?)(?: fetch and pay)? bill\b/i.exec(text)?.[1] ??
      /^(.+?)(?: fetch and pay)? bill\b/i.exec(text)?.[1] ??
      /\bdebited on \S+ for (.+?) (?:subscription|payment)/i.exec(text)?.[1] ?? '';
    const bank = BANKS.find(([p]) => p.test(text))?.[1] ?? '';
    const { name } = classify(payee, 'autopay');
    return {
      type: 'upcoming',
      kind: isCard ? 'card_bill' : future ? 'autopay' : 'bill',
      title: isCard ? `${bank.replace(/ (Bank|Card)$/, '') || 'Card'} card bill` : name ? (future ? name : `${name} bill`) : future ? 'Auto-pay' : 'Bill',
      amount: money.amount, dueOn: due.day, account: accountList[0] ?? null,
    };
  }

  if (!done || !money) return ignored(/\bbal(?:ance)?\b/i.test(text) ? 'balance' : 'not_money');
  if (!/a\/c|\bacct?\b|account|\bcard\b|wallet|\bupi\b|\bbank\b/i.test(text)) return ignored('not_money');
  if (/interest .{0,30}paid on your/i.test(text)) return ignored('notice');

  const out = OUT.exec(text)?.index ?? Infinity;
  const into = IN.exec(text)?.index ?? Infinity;
  const isRefund = /\brefund|\breversed\b|\breversal\b/i.test(text) && !/\bdebited\b/i.test(text);
  const direction: 'out' | 'in' = isRefund || into < out ? 'in' : 'out';

  const instrument: Payment['instrument'] =
    /\batm\b|\bwithdrawn\b|cash ?\*? ?wdl|\bcam\*|\bon (?:axis|hdfc|icici|sbi|state) bank\b.{0,12}\d{2}-\d{2}-\d{4}/i.test(text) ? 'atm'
    : /autopay|mandate|\be?nach\b|info ?ach|\bach\b/i.test(text) ? 'autopay'
    : /\bupi\b|@[a-z]{2,}/i.test(text) ? 'upi'
    : /\bcard\b/i.test(text) && !/debited from a\/c|blockcard/i.test(text) ? 'card'
    : /blockcard/i.test(text) ? 'card'
    : 'bank';

  // The bank's own date, unless it is missing or clearly not this message's.
  const stated = found.find((d) => d.day <= today && Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d.day}T00:00:00Z`) <= 40 * DAY);
  const at = !stated || (stated.day === today && !stated.clock) ? ctx.now : instant(stated.day, stated.clock ?? '12:00', ctx.tz);

  let raw = otherSide(text);
  const own = accountList[0] ?? null;
  const other = accountList.find((a, i) => i > 0 && a !== own);
  if (!raw && other && /&|\band\b|from (?:a\/c|account)/i.test(text)) raw = `Account ${other}`;

  let { name, category, nature } = classify(raw, instrument);
  if (direction === 'in') {
    category = 'other';
    nature = /payment .{0,60}(?:received|credited).{0,40}credit card|received on your .{0,24}credit card/i.test(text) ? 'card_payment' : isRefund ? 'refund' : 'income';
    if (nature === 'refund') category = classify(raw, 'card').category;
  }
  if ((other && ctx.ownAccounts?.includes(other)) || ctx.ownNames?.some((n) => n && raw.toLowerCase().includes(n.toLowerCase()))) nature = 'own_transfer';
  if (!name) name = nature === 'income' ? 'Money in' : instrument === 'upi' ? 'UPI payment' : instrument === 'card' ? 'Card payment' : /\b(?:imps|neft|rtgs)\b/i.test(text) ? 'Bank transfer' : 'Payment';

  const reference = /\b(?:ref(?:erence)?(?: ?(?:no|number))?|refno|rrn|upi ref no|upi|imps|neft rrn)[\s.:#-]*([a-z]*\d[a-z0-9]{7,21})/i.exec(text)?.[1] ?? null;
  return {
    type: 'payment', direction, ...money, merchant: name, category, nature, instrument, account: own,
    bank: BANKS.find(([p]) => p.test(text))?.[1] ?? null, at, reference,
  };
}
