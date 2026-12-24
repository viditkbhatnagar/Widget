import { act, emptyHub, readHoldings, takeMessage, takePrices, tidy, type Action, type Hub, type Outcome } from './hub.ts';
import { look } from './look.ts';
import { takeNotification, type Notice } from './notifications.ts';
import { sampleHub } from './sample.ts';

/** The app talks to this file in JSON text, so the same code runs in the app, its widgets, its shortcuts and the tests. */
const open = (text: string): Hub => {
  const start = emptyHub();
  const saved = text ? (JSON.parse(text) as Partial<Hub>) : {};
  return { ...start, ...saved, settings: { ...start.settings, ...saved.settings } };
};
const answer = (o: Outcome, now: number, tz: string) => JSON.stringify({ hub: o.changed ? JSON.stringify(tidy(o.hub, now, tz)) : null, said: o.said });

export const screen = (hub: string, now: number, tz: string): string => JSON.stringify(look(open(hub), now, tz));
/** Several moments at once, for a widget's timeline. Widgets have little memory, so they get no long lists. */
export const screens = (hub: string, times: string, tz: string): string => { const h = open(hub); return JSON.stringify((JSON.parse(times) as number[]).map((t) => look(h, t, tz, true))); };
export const message = (hub: string, text: string, now: number, tz: string): string => answer(takeMessage(open(hub), text, now, tz), now, tz);
export const notification = (hub: string, notice: string, now: number, tz: string): string => answer(takeNotification(open(hub), JSON.parse(notice) as Notice, now, tz), now, tz);
export const action = (hub: string, a: string, now: number, tz: string): string => answer(act(open(hub), JSON.parse(a) as Action, now, tz), now, tz);
export const prices = (hub: string, kind: 'amfi' | 'nse' | 'bse', file: string, now: number, tz: string): string => answer(takePrices(open(hub), kind, file, now), now, tz);
export const holdings = (sheets: string): string => JSON.stringify(readHoldings(JSON.parse(sheets)));
export const wanted = (hub: string): string => { const h = open(hub); return JSON.stringify({ funds: h.holdings.some((x) => x.kind === 'fund'), stocks: h.holdings.some((x) => x.kind === 'stock'), missing: h.holdings.filter((x) => x.kind === 'stock' && !h.prices[x.isin]).length, pricesAt: h.seen.prices ?? 0 }); };
export const sample = (now: number, tz: string): string => JSON.stringify(sampleHub(now, tz));
