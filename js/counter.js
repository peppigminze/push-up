// Zähllogik für Liegestütze. Reines Modul: Landmarken rein, Zustand raus.
// Landmarken nach MediaPipe Pose: 11/12 Schultern, 13/14 Ellbogen, 15/16 Hände, 23/24 Hüften.
const SENS = {
  easy: { down: 0.42, up: 0.26 },
  normal: { down: 0.55, up: 0.24 },
  strict: { down: 0.72, up: 0.18 },
};
const ARMS = [[11, 13, 15], [12, 14, 16]];
const MIN_VIS = 0.5;
const TAU = 70;          // ms, Glättung
const MIN_REP = 450;     // ms zwischen zwei Zählungen
const MIN_DOWN = 60;     // ms unten, damit ein einzelner Messfehler nicht zählt
const LOST_RESET = 1500; // ms ohne Person
const POSTURE_RESET = 700;

const clamp = (x) => Math.max(0, Math.min(1, x));
const mid = (a, b, k) => (a[k] + b[k]) / 2;

export function angle3(a, b, c) {
  const u = [a.x - b.x, a.y - b.y, a.z - b.z], v = [c.x - b.x, c.y - b.y, c.z - b.z];
  const n = Math.hypot(...u) * Math.hypot(...v);
  if (!n) return 180;
  return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / n))) * 180 / Math.PI;
}

/** Misst eine Pose. null, wenn kein Arm gut sichtbar ist. */
export function measure(lm, world) {
  if (!lm || !world) return null;
  const seen = ARMS.filter((arm) => arm.every((i) => (lm[i].visibility ?? 1) >= MIN_VIS));
  if (!seen.length) return null;
  const avg = (f) => seen.reduce((s, arm) => s + f(arm), 0) / seen.length;
  const angle = avg(([s, e, w]) => angle3(world[s], world[e], world[w]));
  const shoulderY = avg(([s]) => lm[s].y), wristY = avg(([, , w]) => lm[w].y);
  // Neigung des Rumpfs gegen die Waagrechte, unabhängig vom Blickwinkel
  const t = ['x', 'y', 'z'].map((k) => mid(world[23], world[24], k) - mid(world[11], world[12], k));
  const torso = Math.asin(Math.min(1, Math.abs(t[1]) / (Math.hypot(...t) || 1))) * 180 / Math.PI;
  return { angle, shoulderY, wristY, height: wristY - shoulderY, torso };
}

export class RepCounter {
  constructor(sens = 'normal') { this.th = SENS[sens] ?? SENS.normal; this.count = 0; this.reset(); }

  reset() {
    this.phase = 'search'; // search -> up -> down -> up
    this.s = null; this.top = 0; this.lastSeen = -Infinity; this.badSince = null;
    this.downAt = 0; this.upRef = null; this.maxMove = null;
    this.lastRep ??= -Infinity;
  }

  /** @returns {{counted:boolean, phase:string, depth:number, hint:string}} */
  update(lm, world, t) {
    const m = measure(lm, world);
    if (!m) {
      if (t - this.lastSeen > LOST_RESET) this.reset();
      return this.out(false, 0, 'lost');
    }
    const dt = t - this.lastSeen;
    this.lastSeen = t;
    if (!this.s || dt > 600) this.s = { ...m };
    else { const a = 1 - Math.exp(-dt / TAU); for (const k in m) this.s[k] += a * (m[k] - this.s[k]); }
    const s = this.s;

    // Haltung: Rumpf eher waagrecht, Hände unter den Schultern
    if (s.torso > 52 || s.height <= 0.01) {
      this.badSince ??= t;
      if (t - this.badSince > POSTURE_RESET) { this.phase = 'search'; this.top = 0; }
      return this.out(false, 0, 'posture');
    }
    this.badSince = null;

    // Höhe bei gestreckten Armen als Referenz, folgt langsam kleinen Positionswechseln
    if (s.angle > 140) {
      if (!this.top || s.height > this.top) this.top = s.height;
      else if (s.height > this.top * 0.8) this.top += (s.height - this.top) * Math.min(1, dt / 1500);
    }
    if (!this.top) return this.out(false, 0, 'straighten');

    const byAngle = clamp((155 - s.angle) / 65);
    const byHeight = clamp((1 - s.height / this.top) / 0.45);
    const depth = (byAngle + byHeight) / 2;

    if (this.phase === 'search') {
      if (depth < this.th.up) { this.phase = 'up'; this.upRef = { ...s }; }
      return this.out(false, depth, this.phase === 'up' ? 'ready' : 'straighten');
    }
    if (this.phase === 'up') {
      if (depth < this.th.up) this.upRef = { ...s };
      if (depth > this.th.down) { this.phase = 'down'; this.downAt = t; this.low = { ...s }; }
      return this.out(false, depth, 'go');
    }
    if (s.shoulderY > this.low.shoulderY) this.low = { ...s };
    if (depth < this.th.up) {
      this.phase = 'up';
      // Hände stehen, Schultern bewegen sich. Bei Armbewegungen in der Luft ist es umgekehrt.
      const shoulders = this.low.shoulderY - this.upRef.shoulderY;
      const hands = Math.abs(this.low.wristY - this.upRef.wristY);
      const ok = shoulders > hands * 1.3 && t - this.downAt >= MIN_DOWN && t - this.lastRep >= MIN_REP;
      this.upRef = { ...s };
      if (ok) { this.lastRep = t; this.count++; }
      return this.out(ok, depth, 'go');
    }
    return this.out(false, depth, 'push');
  }
  out(counted, depth, hint) { return { counted, depth, hint, phase: this.phase }; }
}
