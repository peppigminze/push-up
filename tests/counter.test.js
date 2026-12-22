import test from 'node:test'; import assert from 'node:assert/strict';
import { RepCounter } from '../js/counter.js';
let seed = 1; const rnd = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 2;
/** Einfaches Körpermodell. bend 0..1, mode: plank | curl | stand. Kamera von vorne oder seitlich. */
function pose(bend, { view = 'side', mode = 'plank', noise = 0 } = {}) {
  const U = 0.3, F = 0.27, T = 0.5, ang = (170 - 95 * bend) * Math.PI / 180;
  const reach = Math.sqrt(U * U + F * F - 2 * U * F * Math.cos(ang));
  const pts = Array.from({ length: 33 }, () => [0, 0, 0]); // x längs (Kopf -), y nach unten, z quer
  [[11, 13, 15, 23, -1], [12, 14, 16, 24, 1]].forEach(([s, e, w, h, side]) => {
    const z = side * 0.18, plank = mode === 'plank';
    const S = plank ? [0, -reach, z] : [0, -1.4, z];
    const off = U * F * Math.sin(ang) / reach, along = Math.sqrt(U * U - off * off);
    let W, E;
    if (plank) { W = [0, 0, z]; E = [off * .7, -reach + along, z + side * off * .7]; }
    else { const a = (mode === 'curl' ? bend : 0) * 2.4; E = [0, S[1] + U, z]; W = [-Math.sin(a) * F, E[1] + Math.cos(a) * F, z]; }
    pts[s] = S; pts[e] = E; pts[w] = W; pts[h] = plank ? [T, -reach * .8 + .05, z * .7] : [0, S[1] + T, z * .7];
  });
  const cam = (p) => (view === 'side' ? [p[0], p[1], p[2]] : [p[2], p[1], p[0]]);
  const n = () => rnd() * noise;
  const world = pts.map((p) => { const [x, y, z] = cam(p); return { x: x + n(), y: y + n(), z: z + n() * 2, visibility: 1 }; });
  const lm = pts.map((p) => { const [x, y, z] = cam(p), f = 0.8 / (2 + z); return { x: .5 + (x + n()) * f, y: .7 + (y + n()) * f, z: 0, visibility: 1 }; });
  return [lm, world];
}
function run({ reps = 5, period = 1800, fps = 25, depth = 1, sens, drop, ...o }) {
  const c = new RepCounter(sens); const end = 1000 + reps * period + 600;
  for (let t = 0; t < end; t += 1000 / fps) {
    const x = t - 1000, b = x < 0 || x > reps * period ? 0 : depth * (1 - Math.cos(x / period * 2 * Math.PI)) / 2;
    if (drop && rnd() > 1 - drop * 2) c.update(null, null, t); else c.update(...pose(b, o), t);
  }
  return c.count;
}
for (const view of ['side', 'front']) {
  test(`${view}: zählt genau`, () => { for (const reps of [1, 5, 40]) assert.equal(run({ reps, view }), reps); });
  test(`${view}: schnell, langsam, wenig Bilder`, () => {
    assert.equal(run({ reps: 10, period: 850, view }), 10); assert.equal(run({ reps: 4, period: 5000, view }), 4);
    assert.equal(run({ reps: 10, fps: 10, view }), 10);
  });
  test(`${view}: Messrauschen und Aussetzer`, () => {
    assert.equal(run({ reps: 30, noise: 0.025, view }), 30); assert.equal(run({ reps: 30, noise: 0.015, drop: 0.15, view }), 30);
  });
  test(`${view}: halbe Wiederholungen zählen nicht`, () => assert.equal(run({ reps: 10, depth: 0.35, view }), 0));
  test(`${view}: Halten zählt nicht`, () => assert.equal(run({ reps: 20, depth: 0, noise: 0.03, view }), 0));
  test(`${view}: Stehen und Armbeugen zählen nicht`, () => {
    assert.equal(run({ reps: 10, mode: 'stand', view }), 0); assert.equal(run({ reps: 10, mode: 'curl', view }), 0);
  });
}
test('Empfindlichkeit wirkt', () => {
  assert.equal(run({ reps: 5, depth: 0.62, sens: 'easy' }), 5); assert.equal(run({ reps: 5, depth: 0.62, sens: 'strict' }), 0);
  assert.equal(run({ reps: 5, sens: 'strict' }), 5);
});
