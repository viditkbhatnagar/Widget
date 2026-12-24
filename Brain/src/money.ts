const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Paise to "₹1,23,456". Paise are shown only when asked for. */
export function inr(paise: number, withPaise = false): string {
  const sign = paise < 0 ? '-' : '';
  const value = Math.abs(paise) / 100;
  return `${sign}₹${withPaise && paise % 100 ? exact.format(value) : rupees.format(value)}`;
}
export function percent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}%`;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function list(words: string[]): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}
