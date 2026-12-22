import test from 'node:test'; import assert from 'node:assert/strict'; import crypto from 'node:crypto';
import { next, message, toUtc, local } from '../worker/src/time.js';
import { encrypt } from '../worker/src/webpush.js';
const TZ = 'Europe/Zurich', T = ['09:00', '17:00', '21:00', '23:00'], iso = (x) => new Date(x.at).toISOString();
test('Nächste Erinnerung, Winter, Sommer und Umstellung', () => {
  assert.equal(iso(next(Date.parse('2026-12-22T09:00Z'), T, TZ)), '2027-01-01T08:00:00.000Z');
  assert.equal(iso(next(Date.parse('2027-01-05T08:00Z'), T, TZ)), '2027-01-05T16:00:00.000Z');
  assert.equal(iso(next(Date.parse('2027-01-05T22:00Z'), T, TZ)), '2027-01-06T08:00:00.000Z');
  assert.equal(iso(next(Date.parse('2027-03-27T22:30Z'), T, TZ)), '2027-03-28T07:00:00.000Z');
  assert.equal(iso(next(Date.parse('2027-10-30T21:30Z'), T, TZ)), '2027-10-31T08:00:00.000Z');
  assert.equal(next(0, [], TZ), null);
  let now = Date.parse('2027-01-01T00:00Z'), n = 0; // ein ganzes Jahr: genau 4 pro Tag
  for (;;) { const x = next(now, T, TZ); if (x.day > '2027-12-31') break; assert.equal(local(x.at, TZ).time, x.time); now = x.at; n++; }
  assert.equal(n, 1460);
});
test('Text und Schweigen', () => {
  const at = (time) => ({ day: '2027-01-05', time });
  assert.equal(message(at('09:00'), T, { day: '2027-01-04', count: 4 }).body, 'Heute stehen 5 Liegestütze an.');
  assert.equal(message(at('17:00'), T, { day: '2027-01-05', count: 2 }).body, 'Noch 3 von 5 für heute.');
  assert.match(message(at('23:00'), T, null).title, /Letzte/);
  assert.equal(message(at('21:00'), T, { day: '2027-01-05', count: 5 }), null);
});
test('Verschlüsselung lässt sich vom Empfänger öffnen (RFC 8291)', async () => {
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
  const b = Buffer.from(await encrypt('Grüezi', { p256dh: ua.getPublicKey('base64url'), auth: auth.toString('base64url') }));
  const salt = b.subarray(0, 16), len = b[20], as = b.subarray(21, 21 + len), ct = b.subarray(21 + len);
  const h = (s, k, i, l) => Buffer.from(crypto.hkdfSync('sha256', k, s, i, l));
  const ikm = h(auth, ua.computeSecret(as), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), as]), 32);
  const d = crypto.createDecipheriv('aes-128-gcm', h(salt, ikm, 'Content-Encoding: aes128gcm\0', 16), h(salt, ikm, 'Content-Encoding: nonce\0', 12));
  d.setAuthTag(ct.subarray(-16));
  const out = Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]);
  assert.equal(out.at(-1), 2); assert.equal(out.subarray(0, -1).toString(), 'Grüezi');
});
test('ntfy-Kanal: nur Neues, nichts Abgelaufenes', async () => {
  const { after, wire, TOPIC } = await import('../worker/src/ntfy.js');
  const at = 1e12, m = (id, ago, until) => ({ id, time: (at - ago) / 1000, until: at + until });
  const log = [m('a', 7200e3, -1), m('b', 1800e3, 1), m('c', 60e3, 1)], ids = (s) => after(log, s, at).map((x) => x.id).join('');
  assert.equal(ids('all'), 'bc'); assert.equal(ids('none'), 'c'); assert.equal(ids('a'), 'bc'); assert.equal(ids('b'), 'c'); assert.equal(ids('c'), ''); assert.equal(ids('weg'), 'bc');
  assert.ok(!wire(log[2]).includes('until')); assert.ok(TOPIC.test(`/liegestuetze-${'a'.repeat(32)}/json`)); assert.ok(!TOPIC.test('/liegestuetze-a/json'));
});
