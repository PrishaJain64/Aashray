/* Small helpers shared by the history pages. */

export const money = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

export const moneyRange = (a, b) =>
  a == null || b == null ? '—' : Math.round(a) === Math.round(b) ? money(a) : money(a) + ' – ' + money(b);

/** "20 Dec 2026, 7:41 pm" in the page language. */
export function when(iso, lang) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}
