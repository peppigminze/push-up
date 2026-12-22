import test from 'node:test'; import assert from 'node:assert/strict';
import * as P from '../js/plan.js';
test('Tagesziel zählt über Zeitumstellung und Schaltjahr', () => {
  assert.equal(P.goalOf('2027-01-01'), 1); assert.equal(P.goalOf('2027-01-02'), 2);
  assert.equal(P.goalOf('2027-03-29'), 88); assert.equal(P.goalOf('2027-12-31'), 365); assert.equal(P.goalOf('2028-12-31'), 366);
  P.yearKeys(2027).forEach((k, i) => assert.equal(P.goalOf(k), i + 1));
});
test('Countdown', () => {
  assert.equal(P.daysUntilStart(new Date(2026, 11, 22, 23, 59)), 10); assert.equal(P.daysUntilStart(new Date(2027, 0, 1)), 0);
});
test('Zustände und Nachholen', () => {
  const t = '2027-01-10';
  assert.equal(P.stateOf('2027-01-05', undefined, t), 'gap');
  const k = '2027-01-05', cam = (e, n, d = t) => { while (n--) e = P.addCamera(k, e, d); return e; };
  let e = cam(undefined, 3); assert.equal(P.stateOf('2027-01-05', e, t), 'partial');
  e = cam(e, 2); assert.equal(P.stateOf('2027-01-05', e, t), 'late');
  e = cam(e, 1, '2027-01-11'); assert.equal(e.doneOn, t);
  assert.equal(P.stateOf(t, undefined, t), 'today'); assert.equal(P.stateOf('2027-01-11', undefined, t), 'future');
  assert.equal(P.stateOf(t, P.editByHand(t, undefined, 10, t), t), 'done');
  assert.equal(P.openKeys(2027, { '2027-01-05': e }, t).length, 8);
});
test('Von Hand bleibt sichtbar, bis die Kamera es belegt', () => {
  const k = '2027-01-05', t = k; let e;
  e = P.addCamera(k, e, t); e = P.editByHand(k, e, 4, t);
  assert.deepEqual(e, { count: 5, manual: 4, doneOn: t }); assert.ok(P.byHand(k, e));
  e = P.editByHand(k, e, -1, t); assert.equal(e.manual, 3); assert.equal(e.doneOn, undefined); e = P.editByHand(k, e, 1, t);
  for (let i = 0; i < 3; i++) { e = P.addCamera(k, e, t); assert.ok(P.byHand(k, e)); }
  e = P.addCamera(k, e, t); assert.deepEqual(e, { count: 5, manual: 0, doneOn: t }); assert.ok(!P.byHand(k, e));
  assert.equal(P.addCamera(k, e, t).count, 6);
  // Minus und wieder Plus macht aus Kamera-Wiederholungen Handeinträge, nie umgekehrt
  assert.equal(P.editByHand(k, P.editByHand(k, e, -2, t), 2, t).manual, 2);
});
