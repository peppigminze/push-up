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

/** Eintrag: count = alle, manual = davon von Hand. doneOn bleibt beim ersten Erreichen stehen. */
function entryOf(key, old, count, manual, todayKey) {
  const next = { count, manual };
  if (count >= goalOf(key)) next.doneOn = old?.doneOn ?? todayKey;
  return next;
}
/** Eine von der Kamera gezählte Wiederholung. Ist das Ziel schon erreicht, ersetzt sie eine von Hand eingetragene. */
export function addCamera(key, old, todayKey) {
  const count = old?.count ?? 0, manual = old?.manual ?? 0;
  return manual && count >= goalOf(key) ? entryOf(key, old, count, manual - 1, todayKey) : entryOf(key, old, count + 1, manual, todayKey);
}
/** Änderung von Hand. Alles Hinzugefügte gilt als "von Hand", abgezogen wird zuerst davon. */
export function editByHand(key, old, delta, todayKey) {
  const count = old?.count ?? 0, manual = old?.manual ?? 0, next = Math.max(0, Math.min(9999, count + delta));
  return entryOf(key, old, next, Math.max(0, manual + next - count), todayKey);
}
export const cameraCount = (entry) => (entry?.count ?? 0) - (entry?.manual ?? 0);
/** Tag erreicht, aber nicht allein mit der Kamera belegt */
export const byHand = (key, entry) => (entry?.count ?? 0) >= goalOf(key) && cameraCount(entry) < goalOf(key);

/** Zusammenfassung für Rangliste und Freunde. Es zählt, was die Kamera belegt hat. */
export function standOf(days, todayKey) {
  const year = Math.max(START_YEAR, +todayKey.slice(0, 4)), s = { year, days: 0, hand: 0, total: 0 };
  for (const [k, e] of Object.entries(days)) {
    if (+k.slice(0, 4) !== year || k > todayKey) continue;
    s.total += cameraCount(e);
    if (e.count >= goalOf(k)) { if (byHand(k, e)) s.hand++; else s.days++; }
  }
  s.total = Math.min(999999, s.total);
  // Ein Feld zum Sortieren: Jahr, dann Tage, dann Liegestütze (gleich gerechnet in firestore.rules)
  return { ...s, rank: year * 1e9 + s.days * 1e6 + s.total };
}
