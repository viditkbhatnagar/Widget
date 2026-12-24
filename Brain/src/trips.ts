import { at as instant, local } from './time.ts';

export interface Trip { kind: 'train' | 'flight'; title: string; day: string; start: number | null; code: string }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function findDay(text: string, today: string): string | null {
  const make = (y: string | undefined, m: number, d: string) => {
    const year = !y ? today.slice(0, 4) : y.length === 2 ? `20${y}` : y;
    const day = `${year}-${String(m).padStart(2, '0')}-${d.padStart(2, '0')}`;
    if (m < 1 || m > 12 || Number(d) < 1 || Number(d) > 31) return null;
    return !y && day < today ? `${Number(year) + 1}${day.slice(4)}` : day;
  };
  let m = /(?<!\d)(\d{1,2})[-/ ]?([a-z]{3})[a-z]*[-/ ,']*(20\d{2}|\d{2})?(?!\d)/i.exec(text);
  if (m && MONTHS.includes(m[2]!.toLowerCase())) return make(m[3], MONTHS.indexOf(m[2]!.toLowerCase()) + 1, m[1]!);
  m = /(?<![\d-])(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})(?!\d)/.exec(text);
  return m ? make(m[3], Number(m[2]), m[1]!) : null;
}

const AIRLINES: [RegExp, string][] = [[/indigo|\b6e[- ]?\d/i, 'IndiGo'], [/air india express|\bix[- ]?\d/i, 'Air India Express'], [/air india|\bai[- ]?\d{3}/i, 'Air India'], [/akasa|\bqp[- ]?\d/i, 'Akasa'], [/spicejet|\bsg[- ]?\d/i, 'SpiceJet'], [/emirates|\bek[- ]?\d/i, 'Emirates'], [/flydubai|\bfz[- ]?\d/i, 'flydubai'], [/air arabia|\bg9[- ]?\d/i, 'Air Arabia']];

/** Reads a train or flight booking from a message. */
export function readTrip(message: string, now: number, tz: string): Trip | null {
  const text = message.normalize('NFKC').replace(/\s+/g, ' ');
  if (!/\bpnr\b/i.test(text) || /cancel|refund|waitlist(?:ed)? .{0,20}not confirmed|\bcharges?\b.{0,20}pending/i.test(text)) return null;
  const code = /\bpnr(?: ?(?:no|number|is))?[\s.:#-]*([a-z0-9]{6,10})\b/i.exec(text)?.[1]?.toUpperCase();
  if (!code) return null;
  const today = local(now, tz).day;
  const time = /(?:\bdp|\bdep(?:arts?|arture)?|\bstd|\bat|\bon)?[\s.:,-]*(?<!\d)(?<!\d:)([01]?\d|2[0-3]):([0-5]\d)(?!:?\d)\s*(am|pm)?/i.exec(text);
  const hour = time ? (time[3] ? (Number(time[1]) % 12) + (time[3].toLowerCase() === 'pm' ? 12 : 0) : Number(time[1])) : null;

  if (/^\d{10}$/.test(code)) {
    const day = findDay(/\bdoj[\s.:-]*(\S+)/i.exec(text)?.[1] ?? text, today);
    if (!day || day < today) return null;
    const train = /\btrn[\s.:-]*(\d{4,5})|\btrain(?: no)?[\s.:-]*(\d{4,5})/i.exec(text);
    const route = /\b([A-Z]{2,5}) ?(?:-|to) ?([A-Z]{2,5})\b(?=[, ])/.exec(text.replace(/\bPNR\b.*?\d{10}/, ''));
    return { kind: 'train', code, day, title: `Train ${train?.[1] ?? train?.[2] ?? ''}`.trim() + (route ? `, ${route[1]} to ${route[2]}` : ''), start: hour === null ? null : instant(day, `${String(hour).padStart(2, '0')}:${time![2]}`, tz) };
  }
  const airline = AIRLINES.find(([p]) => p.test(text))?.[1];
  const day = findDay(text, today);
  if (!airline || !day || day < today) return null;
  const route = /\b([A-Z]{3}) ?(?:-|–|to) ?([A-Z]{3})\b/.exec(text) ?? /\b([A-Z][a-z]{3,12}) (?:-|to) ([A-Z][a-z]{3,12})\b/.exec(text);
  return { kind: 'flight', code, day, title: `${airline}${route ? `, ${route[1]} to ${route[2]}` : ' flight'}`, start: hour === null ? null : instant(day, `${String(hour).padStart(2, '0')}:${time![2]}`, tz) };
}
