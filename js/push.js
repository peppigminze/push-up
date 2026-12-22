import { PUSH_SERVER } from './config.js';
import { keyOf } from './plan.js';
import * as store from './store.js';
// Eigener Speicherplatz: Gerätekennung und Adresse gehören nicht in die Sicherungsdatei.
const KEY = 'liegestuetz-push';
let st = {}; try { st = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* leer */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* voll */ } };

export const server = () => PUSH_SERVER || st.server || '';
export const isOn = () => !!(st.on && server());
export const viaNtfy = () => st.via === 'ntfy';
export const isAndroid = () => /Android/.test(navigator.userAgent);
/** Kanal für die ntfy-App. Der Name ist geheim: Wer ihn kennt, kann mitlesen. */
export const channel = () => ({ host: new URL(server()).host, topic: `liegestuetze-${st.id}` });
export const isIos = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function call(path, method = 'GET', body) {
  const r = await fetch(server() + path, { method, keepalive: true, body: body && JSON.stringify(body), headers: body && { 'Content-Type': 'application/json' } });
  if (!r.ok) throw new Error(`Dienst: ${r.status}`);
  return r.json();
}
/** Adresse von Hand verbinden, solange in config.js keine steht */
export async function connect(text) {
  const url = new URL(/^https?:/.test(text.trim()) ? text.trim() : `https://${text.trim()}`).origin;
  const r = await (await fetch(`${url}/key`)).json();
  if (r.app !== 'liegestuetz-jahr') throw new Error('Falscher Dienst');
  st.server = url; save();
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function subscribe() {
  const reg = await navigator.serviceWorker.ready, { key } = await call('/key'), want = bytes(key);
  let sub = await reg.pushManager.getSubscription();
  const old = sub?.options.applicationServerKey;
  if (sub && old && String(new Uint8Array(old)) !== String(want)) { await sub.unsubscribe(); sub = null; }
  if (sub) return sub;
  const ask = () => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
  // Googles Push-Dienst lehnt die erste Anmeldung manchmal kurz ab
  for (const wait of [2000, 4000]) {
    try { return await ask(); } catch (e) { if (e.name !== 'AbortError') throw e; }
    await new Promise((r) => setTimeout(r, wait));
  }
  return ask();
}
/** Aus einem Fingertipp heraus aufrufen, sonst zeigt iOS die Frage nicht. */
export async function enable() {
  if (await Notification.requestPermission() !== 'granted') throw Object.assign(new Error('blockiert'), { name: 'Denied' });
  await turnOn('push');
}
/** Zweiter Weg für Android-Handys, bei denen Chrome Google-Push nicht erreicht */
export const enableNtfy = () => turnOn('ntfy');
async function turnOn(via) {
  st.id ??= [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  st.on = true; st.via = via; save();
  try { await sync(); } catch (e) { st.on = false; save(); throw e; }
}
export async function disable() {
  st.on = false; save();
  if (!viaNtfy()) await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe();
  if (st.id) await call(`/device/${st.id}`, 'DELETE').catch(() => {}); // ohne Abo kommt ohnehin nichts mehr an
}
/** Uhrzeiten und heutigen Stand an den Dienst melden */
export async function sync() {
  if (!isOn()) return;
  if (!viaNtfy() && Notification.permission !== 'granted') { st.on = false; save(); return; }
  const day = keyOf(new Date()), sub = viaNtfy() ? null : (await subscribe()).toJSON();
  await call(`/device/${st.id}`, 'PUT', {
    ...(sub ? { sub: { endpoint: sub.endpoint, keys: sub.keys } } : { via: 'ntfy' }), times: store.settings().times,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone, progress: { day, count: store.days()[day]?.count ?? 0 },
  });
}
let timer;
/** Gesammelt melden, damit nicht jede Wiederholung eine Anfrage auslöst */
export function syncSoon(ms = 1500) { clearTimeout(timer); timer = setTimeout(() => sync().catch(() => {}), ms); }
export const test = () => call(`/device/${st.id}/test`, 'POST');
