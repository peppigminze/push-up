// peppigminze-Konto: Anmeldung, Abgleich der Tage, Rangliste, Freunde.
// Baut auf pm-cloud.js auf. Google-Server werden erst angefragt, wenn jemand ein Konto benutzt.
import * as store from './store.js';
import { keyOf, standOf } from './plan.js';
import { mergeDays, sameDays } from './merge.js';

const APP = 'push-up', KEY = 'liegestuetz-konto', SDK = 'https://www.gstatic.com/firebasejs/12.19.0/'; // Version wie in pm-cloud.js
/* Gemerkt auf diesem Gerät: { on, uid, name, dev, at, joined, years: { 2027: { base, pending } } } */
let meta = readMeta();
function readMeta() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }
const saveMeta = () => { try { localStorage.setItem(KEY, JSON.stringify(meta)); return true; } catch { return false; } };
const today = () => keyOf(new Date());
const rid = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** off = nie benutzt, loading, offline, out = abgemeldet, noname = Benutzername fehlt, in */
export const state = { status: meta.on ? 'loading' : 'off', name: meta.name ?? '', email: '', at: meta.at ?? 0, busy: false, error: '', joined: !!meta.joined };
let api, fr, F, db, seq = 0, wiping = false, isBusy = () => false;
const listeners = [];
export const onChange = (f) => listeners.push(f);
const emit = (what) => listeners.forEach((f) => f(what));
const set = (o) => { Object.assign(state, o); emit('state'); };
export const started = () => !!meta.on;
export const signedIn = () => state.status === 'in';

export function errorText(e) {
  if (e?.own) return e.message;
  if (String(e?.code).endsWith('permission-denied')) return 'Die Datenbank lässt das nicht zu. Versuche es in ein paar Sekunden nochmals.';
  if (String(e?.code).endsWith('unavailable') || !navigator.onLine) return 'Keine Verbindung. Prüfe dein Internet.';
  return api?.errorText(e) ?? 'Das Konto ist gerade nicht erreichbar.';
}
const own = (message) => Object.assign(new Error(message), { own: true });
const need = () => { if (!api?.user) throw own('Du bist nicht angemeldet.'); return api.user.uid; };
const ref = (...p) => F.doc(db, 'apps', APP, ...p);
/** Ohne Verbindung warten Schreibzugriffe von Firestore ewig. */
const soon = (p, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(own('Keine Antwort. Prüfe dein Internet.')), ms))]);

/* ---------- Verbinden ---------- */
let connecting;
export function connect() {
  if (api) return Promise.resolve(true);
  return connecting ??= (async () => {
    await null; // erst merken, dann melden: Wer auf die Meldung hin verbindet, landet hier
    if (state.status !== 'in') set({ status: 'loading' });
    try {
      // Jeder Versuch lädt das Script neu: Ein gescheiterter Start bliebe darin sonst gemerkt.
      for (const src of ['pm-cloud.js', 'pm-friends.js']) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
      const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emu');
      const c = await window.PMCloud.init({ app: APP, emulator: local ? { auth: 'http://127.0.0.1:9099', host: '127.0.0.1', port: 8089 } : undefined });
      const { getApp } = await import(SDK + 'firebase-app.js');
      F = await import(SDK + 'firebase-firestore.js'); db = F.getFirestore(getApp('pm-cloud'));
      fr = await window.PMFriends.init({ cloud: c });
      api = c; api.onUser(() => refresh());
      return true;
    } catch (e) { console.warn(e); set({ status: 'offline' }); return false; } finally { connecting = null; }
  })();
}
async function refresh() {
  const my = ++seq, u = api.user;
  if (!u) { lastSent = {}; set({ status: 'out', email: '', error: '', joined: false }); return; }
  let p, failed = false;
  try { p = await soon(api.profile()); } catch (e) { failed = true; console.warn(e); }
  if (my !== seq) return;
  if (!p && failed && meta.uid === u.uid && meta.name) p = { handle: meta.name }; // offline: bekanntes Konto
  if (!p) { set(failed ? { status: 'offline', email: u.email } : { status: 'noname', email: u.email }); return; }
  adopt(u.uid);
  meta.on = true; meta.name = p.handle; saveMeta();
  set({ status: 'in', name: p.handle, email: u.email, joined: !!meta.joined });
  emit('days');
  try { state.joined = meta.joined = !!(await api.board.mine()); saveMeta(); } catch { /* bleibt wie gemerkt */ }
  if (my === seq) sync();
}
/** Wem gehören die Tage auf diesem Gerät? Der erste Anmelder übernimmt sie, jedes weitere Konto hat seinen eigenen Stand. */
function adopt(uid) {
  meta.dev ??= rid();
  if (meta.uid === uid) return;
  if (meta.uid) {
    const box = (id) => `${KEY}.${id}`;
    localStorage.setItem(box(meta.uid), JSON.stringify({ days: store.days(), years: meta.years ?? {} })); // wirft bei vollem Speicher: dann lieber nicht wechseln
    let mine = null; try { mine = JSON.parse(localStorage.getItem(box(uid))); } catch { /* leer */ }
    store.setDays(store.cleanDays(mine?.days)); meta.years = mine?.years ?? {}; localStorage.removeItem(box(uid));
    delete meta.joined; delete meta.at; state.at = 0;
  } else {
    meta.years = {};
    if (Object.keys(store.days()).length) emit('adopted');
  }
  meta.uid = uid; saveMeta();
}

/* ---------- Anmelden ---------- */
const online = async () => { if (!(await connect())) throw own('Das Konto ist gerade nicht erreichbar. Prüfe dein Internet.'); };
export async function signIn(email, pw) { await online(); await api.signIn(email, pw); }
export async function signUp(email, pw, handle) {
  await online();
  await api.signUp(email, pw, { handle, displayName: handle.trim().toLowerCase() }); await refresh();
}
export async function claim(handle) { await api.claimHandle(handle, handle.trim().toLowerCase()); await refresh(); }
export async function resetPassword(email) { await online(); await api.resetPassword(email); }
export async function signOut() {
  await soon(sync(), 6000).catch(() => {});
  meta.on = false; delete meta.joined; saveMeta(); await api.signOut();
}

/* ---------- Abgleich ---------- */
const inYear = (days, y) => Object.fromEntries(Object.entries(days).filter(([k]) => k.startsWith(`${y}-`)));
const putYear = (y, part) => store.setDays({ ...Object.fromEntries(Object.entries(store.days()).filter(([k]) => !k.startsWith(`${y}-`))), ...part });

async function syncYear(uid, y) {
  const box = (meta.years ??= {})[y] ??= {}, r = ref('users', uid, 'jahre', y);
  let sent, merged;
  await F.runTransaction(db, async (tx) => {
    const snap = await tx.get(r), data = snap.data() ?? {}, remote = store.cleanDays(data.days);
    // Der letzte Abgleich kam an, aber die App wurde vor der Antwort geschlossen: hier nachholen, sonst zählt er doppelt.
    if (box.pending && data.dev?.[meta.dev] === box.pending.id) {
      putYear(y, mergeDays(box.pending.local, inYear(store.days(), y), box.pending.merged, today()));
      box.base = box.pending.merged; delete box.pending; saveMeta();
    }
    sent = inYear(store.days(), y); merged = mergeDays(box.base ?? null, sent, remote, today());
    if (sameDays(merged, remote)) return;
    const id = rid(); box.pending = { id, local: sent, merged };
    if (!saveMeta()) throw own('Der Speicher deines Handys ist voll.');
    tx.set(r, { days: merged, dev: { ...data.dev, [meta.dev]: id }, updatedAt: F.serverTimestamp() });
  });
  // Was während der Anfrage dazukam, bleibt erhalten.
  const now = inYear(store.days(), y), next = mergeDays(sent, now, merged, today());
  const changed = !sameDays(now, next);
  if (changed) putYear(y, next);
  box.base = merged; delete box.pending; saveMeta();
  return changed;
}
let running, again = false, timer;
export function sync() {
  if (!signedIn() || wiping) return Promise.resolve();
  if (running) { again = true; return running; }
  return running = (async () => {
    state.busy = true; emit('state');
    try {
      const uid = need(), work = async () => {
        store.reload(); const m = readMeta(); if (m.uid === uid) meta = m; // ein zweiter Tab kann schon weiter sein
        const years = new Set([String(standOf({}, today()).year), ...Object.keys(meta.years ?? {}), ...Object.keys(store.days()).map((k) => k.slice(0, 4))]);
        let changed = false;
        for (const y of years) changed = (await syncYear(uid, y)) || changed;
        return changed;
      };
      const changed = await (navigator.locks ? navigator.locks.request('liegestuetz-abgleich', work) : work());
      meta.at = Date.now(); saveMeta(); Object.assign(state, { at: meta.at, error: '' });
      if (changed) emit('days');
      publishSoon();
    } catch (e) { console.warn(e); state.error = errorText(e); }
    state.busy = false; running = null; emit('state');
    if (again) { again = false; syncSoon(); }
  })();
}
/** Gesammelt abgleichen. Während einer Kamerarunde wartet der Abgleich, bis sie fertig ist. */
export function syncSoon(ms = 2500) {
  if (!signedIn()) return;
  clearTimeout(timer); timer = setTimeout(() => { if (!isBusy()) sync(); }, ms);
}
export const pauseWhile = (f) => { isBusy = f; };

/* ---------- Stand veröffentlichen ---------- */
let lastSent = {}, lastAt = 0, pubTimer, retried = false;
const GAP = 6500; // die Regeln erlauben höchstens alle 5 s einen Eintrag
function publishSoon() { clearTimeout(pubTimer); pubTimer = setTimeout(() => publish().catch((e) => console.warn(e)), Math.max(0, lastAt + GAP - Date.now())); }
const card = () => ({ uid: need(), name: state.name, updatedAt: F.serverTimestamp(), ...standOf(store.days(), today()) });
async function publish() {
  if (!signedIn() || wiping) return;
  const uid = need(), stand = standOf(store.days(), today()), day = today(), id = JSON.stringify([uid, stand]);
  const friends = { ...card(), day, today: Math.min(9999, store.days()[day]?.count ?? 0) }, fid = JSON.stringify([id, day, friends.today]);
  const jobs = [];
  if (lastSent.stats !== fid) jobs.push(F.setDoc(ref('stats', uid), friends).then(() => { lastSent.stats = fid; }));
  if (state.joined && lastSent.board !== id) {
    jobs.push(F.updateDoc(ref('public', uid), card()).then(() => { lastSent.board = id; }, (e) => {
      if (e.code !== 'not-found') throw e;
      state.joined = meta.joined = false; saveMeta(); emit('state'); // auf einem anderen Gerät ausgetreten
    }));
  }
  if (!jobs.length) return;
  lastAt = Date.now();
  try { await soon(Promise.all(jobs)); retried = false; } catch (e) {
    // Ein zweites Gerät desselben Kontos war gerade schneller: nach der Sperrzeit genau einmal wiederholen.
    if (!retried) { retried = true; publishSoon(); }
    throw e;
  }
  emit('rank');
}
export async function join() {
  const uid = need();
  await soon(F.setDoc(ref('public', uid), card()));
  lastAt = Date.now(); lastSent.board = JSON.stringify([uid, standOf(store.days(), today())]);
  state.joined = meta.joined = true; saveMeta(); emit('state');
}
export async function leave() {
  await soon(F.deleteDoc(ref('public', need())));
  state.joined = meta.joined = false; delete lastSent.board; saveMeta(); emit('state');
}

/* ---------- Rangliste und Freunde ---------- */
const int = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
const row = (d) => ({ uid: d.uid, name: String(d.name ?? '?').slice(0, 24), year: int(d.year), days: int(d.days), hand: int(d.hand), total: int(d.total), day: String(d.day ?? ''), today: int(d.today) });
/** Einträge aus früheren Jahren stehen hinten und fallen weg. */
export async function top(n = 50) {
  await online();
  const y = standOf({}, today()).year;
  const rows = (await soon(api.board.top('rank', n))).map(row).filter((r) => r.year === y);
  if (!rows.length && !navigator.onLine) throw own('Keine Verbindung. Die Rangliste braucht Internet.');
  return rows;
}
export const me = () => ({ uid: api?.user?.uid, name: state.name, ...standOf(store.days(), today()), day: today(), today: store.days()[today()]?.count ?? 0 });

/** Freundschaften gelten für alle peppigminze-Apps (pm-friends.js), dazu der Stand aus dieser App. */
export async function friends() {
  need();
  const { friends: ok, asked, sent } = await fr.list(), y = standOf({}, today()).year;
  const cards = await soon(Promise.all(ok.map((f) => F.getDoc(ref('stats', f.uid)).then((d) => d.data(), () => null))));
  return { asked, sent, rows: ok.map((f, i) => ({ ...row({ ...(cards[i]?.year === y ? cards[i] : {}), uid: f.uid, name: f.name }), id: f.id })) };
}
/** @returns {'sent'|'friends'} */
export const ask = (name) => fr.ask(name);
export const accept = (id) => fr.accept(id);
export const unfriend = (id) => fr.remove(id);

/* ---------- Löschen ---------- */
async function wipe() {
  const uid = need();
  clearTimeout(timer); clearTimeout(pubTimer); await running;
  await Promise.all([F.deleteDoc(ref('public', uid)), F.deleteDoc(ref('stats', uid))]);
  for (const d of await api.data.list('jahre')) await api.data.del('jahre', d.id);
}
function forget() { meta = { dev: meta.dev }; saveMeta(); lastSent = {}; Object.assign(state, { at: 0, joined: false, name: '' }); }
/** Löscht alles, was diese App online gespeichert hat. Der Stand auf dem Handy und die Freunde (für alle Apps) bleiben. */
export async function deleteData() {
  wiping = true;
  try { await soon(wipe(), 30000); forget(); await api.signOut(); } finally { wiping = false; }
}
/** Löscht zusätzlich das peppigminze-Konto selbst. Das Passwort wird geprüft, bevor etwas verschwindet. */
export async function deleteAccount(pw) {
  await api.signIn(api.user.email, pw);
  wiping = true;
  try { await soon(wipe(), 30000); await fr.removeAll(); await api.deleteAccount(pw, ['jahre']); forget(); } finally { wiping = false; }
}

/* ---------- Rahmen ---------- */
if (meta.on) connect();
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncSoon(300); });
addEventListener('online', () => { if (state.status === 'offline') api ? refresh() : connect(); else syncSoon(300); });
