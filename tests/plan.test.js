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
  let e = P.withCount('2027-01-05', undefined, 3, t); assert.equal(P.stateOf('2027-01-05', e, t), 'partial');
  e = P.withCount('2027-01-05', e, 5, t); assert.equal(P.stateOf('2027-01-05', e, t), 'late');
  e = P.withCount('2027-01-05', e, 6, '2027-01-11'); assert.equal(e.doneOn, t);
  assert.equal(P.stateOf(t, undefined, t), 'today'); assert.equal(P.stateOf('2027-01-11', undefined, t), 'future');
  assert.equal(P.stateOf(t, P.withCount(t, undefined, 10, t), t), 'done');
  assert.equal(P.openKeys(2027, { '2027-01-05': e }, t).length, 8);
});
