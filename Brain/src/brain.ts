import { act, emptyHub, readHoldings, takePrices, tidy, type Action, type Hub, type Outcome } from './hub.ts';
import { estimateFood } from './food.ts';
import { look } from './look.ts';
import { takeNotification, takeText, type Notice } from './notifications.ts';
import { sampleHub } from './sample.ts';
import { addDays, at, dayAt, HOUR, MINUTE } from './time.ts';

/** The app talks to this file in JSON text, so the same code runs in the app, its widgets, its shortcuts and the tests. */
const open = (text: string): Hub => {
  const start = emptyHub();
  const saved = text ? (JSON.parse(text) as Partial<Hub>) : {};
  return { ...start, ...saved, settings: { ...start.settings, ...saved.settings } };
};
const answer = (o: Outcome, now: number, tz: string) => {
  const kept = o.changed ? tidy(o.hub, now, tz) : null;
  return JSON.stringify({ hub: kept && JSON.stringify(kept.hub), old: kept?.old.length ? `${kept.old.join('\n')}\n` : null, said: o.said, quiet: !o.changed || !!o.quiet });
};

export const screen = (hub: string, now: number, tz: string): string => JSON.stringify(look(open(hub), now, tz));
/** The moments a widget should change at: now and then, and whenever a call starts or ends or the day turns. */
export function turns(hub: Hub, now: number, tz: string): number[] {
  const until = now + 6 * HOUR;
  const exact = [...hub.calls.flatMap((c) => [c.start, c.end]), ...hub.trips.flatMap((t) => t.start ?? []), at(addDays(dayAt(now, tz), 1), '00:00', tz)].filter((t) => t > now && t < until);
  const steps = [0, 20, 40, 60, 80, 100, 120, 160, 200, 240, 300, 360].map((m) => now + m * MINUTE).filter((t) => t === now || !exact.some((e) => Math.abs(e - t) < 6 * MINUTE));
  return [...new Set([...steps, ...exact])].sort((a, b) => a - b).slice(0, 18);
}
/** Everything a widget shows over the next hours. Widgets have little memory, so they get no long lists. */
export const timeline = (hub: string, now: number, tz: string): string => { const h = open(hub); return JSON.stringify(turns(h, now, tz).map((t) => ({ at: t, screen: look(h, t, tz, true) }))); };
export const message = (hub: string, text: string, sender: string | null, now: number, tz: string): string => answer(takeText(open(hub), text, sender, now, tz), now, tz);
export const notification = (hub: string, notice: string, now: number, tz: string): string => answer(takeNotification(open(hub), JSON.parse(notice) as Notice, now, tz), now, tz);
export const action = (hub: string, a: string, now: number, tz: string): string => answer(act(open(hub), JSON.parse(a) as Action, now, tz), now, tz);
export const prices = (hub: string, kind: 'amfi' | 'nse' | 'bse', file: string, now: number, tz: string): string => answer(takePrices(open(hub), kind, file, now), now, tz);
export const holdings = (sheets: string): string => JSON.stringify(readHoldings(JSON.parse(sheets)));
export const wanted = (hub: string): string => { const h = open(hub); return JSON.stringify({ funds: h.holdings.some((x) => x.kind === 'fund'), stocks: h.holdings.some((x) => x.kind === 'stock'), missing: h.holdings.filter((x) => x.kind === 'stock' && !h.prices[x.isin]).length, pricesAt: h.seen.prices ?? 0 }); };
/** Whether the food table knows everything in a meal. If not, the iPhone's own model estimates it. */
export const knowsMeal = (what: string): string => JSON.stringify(estimateFood(what)?.complete ?? false);
export const sample = (now: number, tz: string): string => JSON.stringify(sampleHub(now, tz));
