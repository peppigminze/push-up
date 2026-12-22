import { isKey } from './plan.js';
const KEY = 'liegestuetz-jahr';
const DEFAULTS = { sound: 'voice', sens: 'normal', facing: 'user', times: ['09:00', '17:00', '21:00', '23:00'] };
let data = read();

export function cleanDays(raw) {
  const days = {};
  for (const [k, e] of Object.entries(raw ?? {})) {
    if (!isKey(k) || !Number.isInteger(e?.count) || e.count < 1 || e.count > 9999) continue;
    days[k] = { count: e.count, manual: Number.isInteger(e.manual) ? Math.max(0, Math.min(e.count, e.manual)) : 0 };
    if (typeof e.doneOn === 'string' && isKey(e.doneOn)) days[k].doneOn = e.doneOn;
  }
  return days;
}
function clean(raw) {
  const days = cleanDays(raw?.days);
  const s = { ...DEFAULTS, ...raw?.settings };
  if (!['voice', 'beep', 'off'].includes(s.sound)) s.sound = DEFAULTS.sound;
  if (!['easy', 'normal', 'strict'].includes(s.sens)) s.sens = DEFAULTS.sens;
  if (!['user', 'environment'].includes(s.facing)) s.facing = DEFAULTS.facing;
  s.times = Array.isArray(s.times) ? [...new Set(s.times.filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort().slice(0, 8) : [...DEFAULTS.times];
  delete s.remind;
  return { app: KEY, v: 1, days, settings: s };
}
function read() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return clean(null); }
}
/** @returns {boolean} false, wenn das Gerät nicht speichern konnte */
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}
export const days = () => data.days;
export const settings = () => data.settings;
export function setDay(key, entry) {
  if (entry.count) data.days[key] = entry; else delete data.days[key];
  return save();
}
/** Ersetzt alle Tage, z. B. nach dem Abgleich mit dem Konto. */
export function setDays(days) { data.days = days; return save(); }
export function setSetting(name, value) { data.settings[name] = value; return save(); }
export const exportJson = () => JSON.stringify(data, null, 2);
/** Übernimmt pro Tag den höheren Stand, damit ein alter Export nichts löscht. */
export function importJson(text) {
  const raw = JSON.parse(text);
  if (raw?.app !== KEY) throw new Error('Falsche Datei');
  const inc = clean(raw);
  let n = 0;
  for (const [k, e] of Object.entries(inc.days)) {
    if (e.count > (data.days[k]?.count ?? 0)) { data.days[k] = e; n++; }
  }
  if (!save()) throw new Error('Speicher voll');
  return n;
}
export const reload = () => { data = read(); };
