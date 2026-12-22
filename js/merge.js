// Zusammenführen zweier Stände derselben Person. Reine Funktionen, ohne DOM und Netz.
// base = Stand beim letzten Abgleich. Damit gehen Korrekturen nach unten nicht verloren
// und Wiederholungen von zwei Geräten werden addiert statt überschrieben.
import { goalOf } from './plan.js';

const cam = (e) => (e?.count ?? 0) - (e?.manual ?? 0);
const man = (e) => e?.manual ?? 0;
const same = (a, b) => cam(a) === cam(b) && man(a) === man(b);
const first = (...ds) => ds.filter(Boolean).sort()[0];

export function mergeDay(key, base, local, remote, todayKey) {
  if (same(local, remote)) {
    const doneOn = first(local?.doneOn, remote?.doneOn);
    return local && doneOn ? { ...local, doneOn } : local;
  }
  if (same(local, base)) return remote;
  if (same(remote, base)) return local;
  const camera = Math.max(0, cam(local) + cam(remote) - cam(base));
  // Auf beiden Geräten von Hand ergänzt: vermutlich dieselben Liegestütze, darum nicht addieren.
  const up = man(local) > man(base) && man(remote) > man(base);
  const manual = up ? Math.max(man(local), man(remote)) : Math.max(0, man(local) + man(remote) - man(base));
  const count = Math.min(9999, camera + manual);
  if (!count) return undefined;
  const e = { count, manual: Math.min(manual, count) };
  if (count >= goalOf(key)) e.doneOn = first(local?.doneOn, remote?.doneOn) ?? todayKey;
  return e;
}
/** Noch nie abgeglichen: der höhere Stand gewinnt, bei Gleichstand der besser belegte. */
function better(a, b) {
  if (!a || !b) return a ?? b;
  return b.count > a.count || (b.count === a.count && man(b) < man(a)) ? b : a;
}
/** @param base null, wenn dieses Gerät noch nie abgeglichen hat */
export function mergeDays(base, local, remote, todayKey) {
  const out = {};
  for (const k of [...new Set([...Object.keys(local), ...Object.keys(remote)])].sort()) {
    const e = base ? mergeDay(k, base[k], local[k], remote[k], todayKey) : better(local[k], remote[k]);
    if (e?.count) out[k] = e;
  }
  return out;
}
export const sameDays = (a, b) => {
  const ks = Object.keys(a);
  return ks.length === Object.keys(b).length && ks.every((k) => b[k] && same(a[k], b[k]) && a[k].doneOn === b[k].doneOn);
};
