// Reine Datums- und Challenge-Logik, ohne DOM.
export const START_YEAR = 2027;

const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const isKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && keyOf(parseKey(k)) === k;
export const challengeYear = (now) => Math.max(START_YEAR, now.getFullYear());
export const daysInYear = (y) => (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 864e5;

/** Tagesziel = Nummer des Tages im Jahr. In UTC gerechnet, damit die Zeitumstellung nicht stört. */
export function goalOf(key) {
  const [y, m, d] = key.split('-').map(Number);
  return (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5 + 1;
}
export const daysUntilStart = (now) =>
  Math.round((Date.UTC(START_YEAR, 0, 1) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);

/** done | late | partial | gap | today | future ("partial" nur für vergangene Tage) */
export function stateOf(key, entry, todayKey) {
  if (key > todayKey) return 'future';
  if ((entry?.count ?? 0) >= goalOf(key)) return entry.doneOn && entry.doneOn > key ? 'late' : 'done';
  if (key === todayKey) return 'today';
  return entry?.count ? 'partial' : 'gap';
}
export function yearKeys(year) {
  return Array.from({ length: daysInYear(year) }, (_, i) => keyOf(new Date(year, 0, 1 + i)));
}
export const openKeys = (year, days, todayKey) =>
  yearKeys(year).filter((k) => ['gap', 'partial'].includes(stateOf(k, days[k], todayKey)));

/** Neuer Eintrag nach Änderung der Anzahl. doneOn bleibt beim ersten Erreichen stehen. */
export function withCount(key, entry, count, todayKey) {
  const c = Math.max(0, Math.min(9999, Math.round(count)));
  const next = { count: c };
  if (c >= goalOf(key)) next.doneOn = entry?.doneOn ?? todayKey;
  return next;
}
