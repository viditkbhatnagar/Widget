export interface Price { isin: string; day: string; price: number; previous: number | null }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function isoDay(text: string): string | null {
  const m = /^(\d{1,2})-([a-z]{3})-(\d{4})$/i.exec(text.trim());
  if (!m) return /^\d{4}-\d{2}-\d{2}$/.test(text.trim()) ? text.trim() : null;
  const month = MONTHS.indexOf(m[2]!.toLowerCase()) + 1;
  return month ? `${m[3]}-${String(month).padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : null;
}

/** AMFI's daily file of mutual fund prices. Columns are found by name, because AMFI has changed their order before. */
export function fundPrices(file: string, wanted: Set<string>): Price[] {
  const lines = file.split(/\r?\n/);
  const header = lines[0]!.split(';').map((h) => h.trim().toLowerCase());
  const priceAt = header.findIndex((h) => h.startsWith('net asset value'));
  const dayAt = header.indexOf('date');
  const isinAt = header.flatMap((h, i) => (h.startsWith('isin') ? [i] : []));
  if (priceAt < 0 || dayAt < 0 || !isinAt.length) return [];
  const found: Price[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(';');
    if (cells.length < header.length) continue;
    const isin = isinAt.map((i) => cells[i]!.trim()).find((c) => wanted.has(c));
    if (!isin) continue;
    const day = isoDay(cells[dayAt]!);
    const price = Number(cells[priceAt]);
    if (day && price > 0) found.push({ isin, day, price, previous: null });
  }
  return found;
}

function rows(file: string): Record<string, string>[] {
  const [head, ...lines] = file.trim().split(/\r?\n/);
  const names = head!.split(',').map((h) => h.trim());
  return lines.map((line) => {
    const cells = line.split(',');
    return Object.fromEntries(names.map((n, i) => [n, (cells[i] ?? '').trim()]));
  });
}
/** NSE's daily file lists shares by symbol. */
export function nsePrices(file: string, bySymbol: Map<string, string>): Price[] {
  return rows(file).flatMap((r) => {
    const isin = bySymbol.get(r.SYMBOL ?? '');
    const day = isoDay(r.DATE1 ?? '');
    const price = Number(r.CLOSE_PRICE);
    if (!isin || !day || !(price > 0) || !/^(EQ|BE|BZ|SM|ST|E1|IV|RR|GB)$/.test(r.SERIES ?? '')) return [];
    return [{ isin, day, price, previous: Number(r.PREV_CLOSE) || null }];
  });
}
/** BSE's daily file lists shares by ISIN. */
export function bsePrices(file: string, wanted: Set<string>): Price[] {
  return rows(file).flatMap((r) => {
    const price = Number(r.ClsPric);
    if (!wanted.has(r.ISIN ?? '') || !r.TradDt || !(price > 0)) return [];
    return [{ isin: r.ISIN!, day: r.TradDt, price, previous: Number(r.PrvsClsgPric) || null }];
  });
}
