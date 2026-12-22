import test from 'node:test'; import assert from 'node:assert/strict';
import { mergeDays, sameDays } from '../js/merge.js';
import { standOf } from '../js/plan.js';
const K = '2027-01-05', T = '2027-01-06', e = (count, manual = 0, doneOn) => ({ count, manual, ...(doneOn && { doneOn }) });
const one = (b, l, r) => mergeDays(b && { [K]: b }, l ? { [K]: l } : {}, r ? { [K]: r } : {}, T)[K];

test('Erstes Anmelden: höherer Stand pro Tag, Markierung bleibt', () => {
  assert.deepEqual(mergeDays(null, { [K]: e(3), '2027-01-02': e(2, 2, '2027-01-02') }, { [K]: e(5, 0, K) }, T), { [K]: e(5, 0, K), '2027-01-02': e(2, 2, '2027-01-02') });
  assert.equal(one(null, e(5, 5), e(5, 0)).manual, 0);
});
test('Nur eine Seite geändert: sie gilt, auch nach unten und beim Löschen', () => {
  assert.deepEqual(one(e(4), e(2), e(4)), e(2)); assert.deepEqual(one(e(4), e(4), e(1)), e(1));
  assert.equal(one(e(4), undefined, e(4)), undefined); assert.equal(one(e(4), e(4), undefined), undefined);
});
test('Zwei Geräte zählen am selben Tag: addieren', () => {
  assert.deepEqual(one(e(1), e(3), e(2)), e(4));
  assert.deepEqual(mergeDays({}, { [K]: e(3) }, { [K]: e(2) }, T)[K], e(5, 0, T)); // Ziel erst zusammen erreicht
});
test('Auf beiden von Hand ergänzt: nicht doppelt', () => {
  assert.deepEqual(mergeDays({}, { [K]: e(5, 5, K) }, { [K]: e(5, 5, T) }, T)[K], e(5, 5, K));
  assert.deepEqual(one(e(2), e(5, 3, K), e(4, 2)), e(5, 3, K));
});
test('Abgleich ist stabil', () => {
  const a = { [K]: e(5, 1, K) }; assert.ok(sameDays(mergeDays(a, a, a, T), a));
  assert.ok(!sameDays(a, {})); assert.ok(!sameDays(a, { [K]: e(5, 0, K) }));
});
test('Stand für die Rangliste zählt nur Belegtes', () => {
  const days = { '2027-01-01': e(1), '2027-01-02': e(2, 1), '2027-01-03': e(2), '2026-05-05': e(9), '2027-01-09': e(99) };
  assert.deepEqual(standOf(days, '2027-01-05'), { year: 2027, days: 1, hand: 1, total: 4, rank: 2027001000004 });
  assert.equal(standOf({}, '2026-12-22').rank, 2027e9);
});
