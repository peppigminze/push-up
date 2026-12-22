import * as P from './plan.js';
import * as store from './store.js';
import * as sound from './sound.js';
import { Session } from './camera.js';
import { modelReady, loadModel } from './assets.js';
import * as push from './push.js';
import { $, el, num, tally, toast } from './ui.js';
import * as cloud from './cloud.js';
import * as konto from './konto.js';
import { mountBar } from './bar.js';

// Kamera, Offline-Modus und Benachrichtigungen gibt es nur über HTTPS.
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.replace(location.href.replace('http:', 'https:'));

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** Klasse für das Feld: erreichte Tage mit Handeintrag bekommen ein eigenes Aussehen. */
const lookOf = (k, s) => (P.byHand(k, store.days()[k]) ? 'hand' : s);
const LABEL = { done: 'erreicht', late: 'nachgeholt', hand: 'von Hand eingetragen', partial: 'angefangen', gap: 'Lücke', today: 'heute offen', future: 'kommt noch' };
const today = () => P.keyOf(new Date());
const long = (k, weekday = true) => P.parseKey(k).toLocaleDateString('de-CH', { ...(weekday && { weekday: 'long' }), day: 'numeric', month: 'long' });
const short = (k) => { const d = P.parseKey(k); return `${d.getDate()}. ${MONTHS[d.getMonth()]}`; };
const pushups = (n) => (n === 1 ? '1 Liegestütz' : `${num(n)} Liegestütze`);
const countOf = (k) => store.days()[k]?.count ?? 0;

let view = 'today', openDay = null, session = null, rendered = '';

function save(key, entry) {
  const ok = store.setDay(key, entry);
  push.syncSoon(); cloud.syncSoon();
  if (!ok) toast('Speichern fehlgeschlagen. Der Speicher deines Handys ist voll oder gesperrt.');
}

/* ---------- Heute ---------- */
function renderToday() {
  const now = new Date(), key = today(), before = P.daysUntilStart(now), year = P.challengeYear(now);
  const started = before <= 0, goal = started ? P.goalOf(key) : 1, have = started ? countOf(key) : 0, done = started && have >= goal;
  $('t-date').textContent = long(key);
  const face = (name, text) => { for (const n of document.querySelectorAll(`[data-h=${name}]`)) n.textContent = text; };
  face('ring', started ? `Tag ${goal}` : 'Start am 1. Januar');
  face('have', started && have ? `${num(have)} von ${num(goal)}` : '');
  const p = started ? Math.min(100, have / goal * 100) : 0;
  $('t-hero').style.setProperty('--p', `${p}%`); $('t-hero').dataset.fill = p === 0 ? 'none' : p === 100 ? 'full' : 'part';
  $('t-hero').classList.toggle('soon', !started);
  for (const t of document.querySelectorAll('[data-h=tally]')) t.replaceChildren(...(started ? [tally(goal, Math.min(have, goal))] : []));
  renderWeek(started, key, year);
  $('t-start').hidden = !started; $('t-start').className = done ? 'btn' : 'btn main';
  $('t-konto').hidden = !['off', 'out'].includes(cloud.state.status);
  $('t-practice').className = started ? 'btn' : 'btn main';
  if (!started) {
    face('num', before);
    face('unit', before === 1 ? 'Tag bis zum Start' : 'Tage bis zum Start');
    $('t-note').textContent = 'Am 1. Januar beginnst du mit einem Liegestütz. Danach kommt jeden Tag einer dazu. Teste bis dahin die Kamera.';
  } else {
    const big = num(done ? have : goal - have);
    face('num', big);
    for (const f of document.querySelectorAll('.face')) f.classList.toggle('long', big.length > 2);
    face('unit', done ? (have === 1 ? 'Liegestütz geschafft' : 'Liegestütze geschafft') : have ? 'noch heute' : goal === 1 ? 'Liegestütz' : 'Liegestütze');
    $('t-note').textContent = done ? (key.endsWith('12-31') ? 'Das war der letzte Tag des Jahres.' : `Morgen sind es ${num(goal + 1)}.`)
      : 'Du kannst sie auf mehrere Runden verteilen.';
    const hand = store.days()[key]?.manual ?? 0;
    if (hand) $('t-note').textContent += ` Davon ${num(hand)} von Hand eingetragen.`;
    $('t-start').textContent = done ? 'Weitere machen' : have ? 'Weiterzählen' : 'Kamera starten';
  }
  const open = started ? P.openKeys(year, store.days(), key) : [];
  $('t-gap').hidden = !open.length;
  if (open.length) {
    const k = open[0], left = P.goalOf(k) - countOf(k);
    $('t-gaptext').textContent = `${open.length === 1 ? '1 Lücke' : `${open.length} Lücken`}. Älteste: ${short(k)}, noch ${num(left)}.`;
    $('t-catch').textContent = 'Nachholen'; $('t-catch').onclick = () => startSession(k);
  }
  const grid = $('t-minigrid'); grid.replaceChildren();
  let ok = 0;
  for (let m = 0; m < 12; m++) {
    const row = el('span', 'mrow');
    for (const k of P.yearKeys(year).filter((x) => +x.slice(5, 7) === m + 1)) {
      const s = P.stateOf(k, store.days()[k], key); if (s === 'done' || s === 'late') ok++;
      row.append(el('i', lookOf(k, s)));
    }
    grid.append(row);
  }
  $('t-minitext').textContent = `${ok} von ${P.daysInYear(year)} Tagen erreicht`;
}

function renderWeek(started, key, year) {
  const box = $('t-week'); box.hidden = !started; box.replaceChildren();
  if (!started) return;
  const d = P.parseKey(key), monday = d.getDate() - (d.getDay() + 6) % 7;
  ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach((w, i) => {
    const k = P.keyOf(new Date(d.getFullYear(), d.getMonth(), monday + i)), cell = el('div', k === key ? 'now' : '', w);
    // Tage ausserhalb des Challenge-Jahrs bleiben leer
    cell.append(+k.slice(0, 4) === year ? dayDot(k, key) : el('i', 'dot'));
    box.append(cell);
  });
}
/** Feld für einen Tag, mit dem Tagesziel als Zahl. Öffnet den Tag. */
function dayDot(k, todayKey) {
  const e = store.days()[k], s = P.stateOf(k, e, todayKey), look = lookOf(k, s), goal = P.goalOf(k);
  const b = el('button', `dot ${look}`, goal);
  if (s === 'partial') b.style.setProperty('--p', `${e.count / goal * 100}%`);
  b.setAttribute('aria-label', `${short(k)}, ${pushups(goal)}, ${LABEL[look]}${look === 'hand' && s === 'late' ? ', nachgeholt' : ''}`);
  b.dataset.key = k; b.onclick = () => showDay(k);
  return b;
}

/* ---------- Jahr ---------- */
function renderYear() {
  const key = today(), year = P.challengeYear(new Date()), keys = P.yearKeys(year), days = store.days();
  $('y-title').textContent = `Dein Jahr ${year}`;
  const st = keys.map((k) => P.stateOf(k, days[k], key));
  const ok = st.filter((s) => s === 'done' || s === 'late').length, gaps = st.filter((s) => s === 'gap' || s === 'partial').length;
  const total = keys.reduce((s, k) => s + (days[k]?.count ?? 0), 0);
  const hand = keys.filter((k) => P.byHand(k, days[k])).length;
  $('y-ok').textContent = ok; $('y-okl').textContent = ok === 1 ? 'Tag erreicht' : 'Tage erreicht';
  $('y-gap').textContent = gaps; $('y-gapl').textContent = gaps === 1 ? 'Lücke' : 'Lücken';
  $('y-total').textContent = num(total);
  $('y-sum').textContent = `${hand ? `${hand === 1 ? '1 Tag ist' : `${hand} Tage sind`} von Hand eingetragen. ` : ''}Die Zahl im Feld ist das Tagesziel.`;
  const wrap = $('y-months'); wrap.replaceChildren();
  MONTHS.forEach((name, m) => {
    const box = el('section', 'month'), head = el('header'), grid = el('div', 'grid');
    const idx = keys.map((_, i) => i).filter((i) => +keys[i].slice(5, 7) === m + 1);
    head.append(el('h2', '', name), el('span', '', `${idx.filter((i) => st[i] === 'done' || st[i] === 'late').length} von ${idx.length}`));
    for (const w of ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']) grid.append(el('span', '', w));
    idx.forEach((i, n) => {
      const k = keys[i], b = dayDot(k, key);
      if (!n) b.style.gridColumnStart = (P.parseKey(k).getDay() + 6) % 7 + 1;
      grid.append(b);
    });
    box.append(head, grid); wrap.append(box);
  });
}

/* ---------- Tag ---------- */
function renderDay() {
  const k = openDay, goal = P.goalOf(k), have = countOf(k), s = P.stateOf(k, store.days()[k], today()), future = s === 'future', ok = have >= goal;
  $('d-title').textContent = long(k);
  const doneOn = store.days()[k]?.doneOn;
  $('d-text').textContent = future ? `An diesem Tag sind ${goal === 1 ? 'es 1 Liegestütz' : `es ${pushups(goal)}`}.`
    : s === 'late' ? `${num(have)} von ${num(goal)}, nachgeholt am ${short(doneOn)}.`
    : ok ? `${num(have)} von ${num(goal)}, erreicht.`
    : `${num(have)} von ${num(goal)}, noch ${num(goal - have)}.`;
  const e = store.days()[k], hand = P.byHand(k, e);
  $('d-hand').hidden = !e?.manual;
  $('d-hand').textContent = e?.manual ? `${num(P.cameraCount(e))} mit Kamera gezählt, ${num(e.manual)} von Hand eingetragen.` : '';
  $('d-edit').hidden = $('d-help').hidden = future;
  $('d-start').hidden = future || (ok && !hand);
  $('d-start').textContent = hand ? 'Mit Kamera belegen' : s === 'today' ? 'Kamera starten' : 'Mit Kamera nachholen';
  $('d-count').textContent = num(have); $('d-minus').disabled = !have;
  $('d-all').hidden = future || ok; $('d-all').textContent = `${num(goal - have)} von Hand eintragen`;
}
function showDay(k) { openDay = k; renderDay(); $('day').showModal(); }
function edit(delta) { save(openDay, P.editByHand(openDay, store.days()[openDay], delta, today())); renderDay(); }
$('d-minus').onclick = () => edit(-1);
$('d-plus').onclick = () => edit(1);
$('d-all').onclick = () => edit(P.goalOf(openDay) - countOf(openDay));
$('d-close').onclick = () => $('day').close();
$('day').onclick = (e) => { if (e.target === $('day')) $('day').close(); };
$('day').onclose = () => {
  const y = scrollY; render(); scrollTo(0, y);
  document.querySelector(`#v-${view} [data-key="${openDay}"]`)?.focus({ preventScroll: true });
};
$('d-start').onclick = () => { const k = openDay; $('day').close(); startSession(k); };

/* ---------- Kamera ---------- */
const HINT = {
  lost: 'Ich sehe dich nicht. Schultern, Ellbogen und Hände müssen im Bild sein.',
  posture: 'Geh in die Liegestützposition, die Hände unter den Schultern.',
  straighten: 'Streck die Arme durch, dann geht es los.',
  ready: 'Bereit. Los geht es.', go: 'Runter.', push: 'Und hoch.',
};
/** key = null: Übungsrunde */
function startSession(key) {
  if (session) return;
  sound.unlock();
  const goal = key ? P.goalOf(key) : 0;
  // Ist der Tag nur dank Handeintrag erreicht, zählt die Runde ab dem Stand der Kamera.
  const prove = key && P.byHand(key, store.days()[key]);
  const before = !key ? 0 : prove ? P.cameraCount(store.days()[key]) : countOf(key);
  let n = before, announced = false, hint = '', hintAt = 0;
  const cam = $('cam'), h = (t) => { $('c-hint').textContent = t; };
  cam.hidden = false; cam.classList.toggle('reached', !!key && n >= goal);
  document.body.style.overflow = 'hidden'; $('main').inert = true; document.querySelector('nav').inert = true;
  $('c-title').textContent = !key ? 'Übungsrunde' : key === today() ? 'Heute' : `Nachholen: ${short(key)}`;
  $('c-num').textContent = num(n); $('c-goal').textContent = key ? `von ${num(goal)}${prove ? ' mit Kamera' : ''}` : 'ohne Wertung';
  $('c-end').textContent = 'Beenden'; $('c-depth').style.height = 0; $('c-flip').hidden = false;
  h('Kamera wird gestartet.'); $('c-end').focus();
  session = new Session({
    video: $('c-video'), canvas: $('c-canvas'), sens: store.settings().sens, facing: store.settings().facing,
    onLoad: (p) => h(p == null ? 'Stell das Handy auf den Boden, etwa 2 Meter vor dich oder quer neben dich.'
      : p < 1 ? `Bewegungserkennung wird einmalig geladen: ${Math.round(p * 100)} %` : 'Bewegungserkennung startet.'),
    onError: (t) => { h(t); $('c-flip').hidden = true; $('c-end').textContent = 'Schliessen'; },
    onUpdate: (r) => {
      $('c-depth').style.height = `${Math.min(100, r.depth * 100)}%`;
      if (r.hint === 'ready' && !announced) { announced = true; sound.ready(); }
      if (r.counted) {
        n++; $('c-num').textContent = num(n);
        cam.classList.remove('pop'); void cam.offsetWidth; cam.classList.add('pop');
        if (key) save(key, P.addCamera(key, store.days()[key], today()));
        if (key && n === goal) { cam.classList.add('reached'); sound.goal(); $('c-end').textContent = 'Fertig'; }
        else sound.rep(n);
      }
      const text = key && n >= goal ? (n > goal ? `Geschafft, plus ${n - goal}.` : 'Geschafft.') : HINT[r.hint];
      // Hinweise nicht flackern lassen
      const t = performance.now();
      if (text !== hint && (t - hintAt > 500 || r.counted)) { hint = text; hintAt = t; h(text); }
    },
  });
  session.start();
}
function endSession() {
  session?.stop(); session = null;
  $('cam').hidden = true; $('cam').classList.remove('pop');
  document.body.style.overflow = ''; $('main').inert = false; document.querySelector('nav').inert = false;
  render(); refreshOffline(); push.syncSoon(0); cloud.syncSoon(0);
}
$('c-end').onclick = endSession;
$('c-flip').onclick = async () => {
  if (!session?.stream) return;
  $('c-flip').disabled = true;
  try { store.setSetting('facing', await session.flip()); } finally { $('c-flip').disabled = false; }
};
$('t-start').onclick = () => startSession(today());
$('t-practice').onclick = () => startSession(null);

/* ---------- Einstellungen ---------- */
for (const seg of document.querySelectorAll('.seg[data-setting]')) seg.onchange = (e) => store.setSetting(seg.dataset.setting, e.target.value);
function renderSettings() {
  const s = store.settings();
  for (const n of ['sound', 'sens']) document.querySelector(`input[name=${n}][value=${s[n]}]`).checked = true;
  renderPush(); konto.renderKonto();
}
/* Erinnerungen */
let pushBusy = false;
function renderPush(msg) {
  const on = push.isOn(), linked = !!push.server(), times = store.settings().times;
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = push.isIos() && !installed, can = push.supported() && !ios, denied = can && Notification.permission === 'denied', ntfy = push.viaNtfy(), droid = push.isAndroid() && linked;
  $('p-connect').hidden = linked;
  $('p-toggle').hidden = !linked || !(on && ntfy) && (!can || denied); $('p-toggle').disabled = pushBusy;
  $('p-toggle').className = on ? 'btn' : 'btn main'; $('p-toggle').textContent = on ? 'Ausschalten' : 'Einschalten';
  $('p-test').hidden = !on;
  $('p-ntfy').hidden = on || !droid; $('p-ntfy').disabled = pushBusy;
  $('p-steps').hidden = $('p-manual').hidden = !(on && ntfy);
  if (on && ntfy) {
    const { host, topic } = push.channel();
    $('p-open').href = `ntfy://${host}/${topic}?display=Liegest%C3%BCtze`; $('p-topic').textContent = topic; $('p-host').textContent = `https://${host}`;
  }
  $('p-text').textContent = msg ?? (on && ntfy ? 'Eingeschaltet über ntfy. Hast du dein Tagesziel erreicht, kommt an diesem Tag keine Erinnerung mehr.'
    : ios ? 'Auf dem iPhone gehen Erinnerungen nur in der installierten App. Füge sie zuerst zum Home-Bildschirm hinzu.'
    : !can ? 'Dieser Browser kann keine Benachrichtigungen empfangen.'
    : !linked ? 'Der Erinnerungsdienst ist noch nicht verbunden. Trage hier seine Adresse ein.'
    : denied ? 'Benachrichtigungen sind gesperrt. Erlaube sie in den Einstellungen deines Handys für diese App.'
    : on ? 'Eingeschaltet. Hast du dein Tagesziel erreicht, kommt an diesem Tag keine Erinnerung mehr.'
    : 'Ausgeschaltet. Du bekommst zu diesen Zeiten eine Nachricht, solange dein Tagesziel offen ist.');
  $('p-add').hidden = times.length >= 8;
  $('p-times').replaceChildren(...times.map((t, i) => {
    const li = el('li'), inp = el('input'), del = el('button', 'btn', 'Entfernen');
    inp.type = 'time'; inp.value = t; inp.setAttribute('aria-label', `Erinnerung ${i + 1}`);
    inp.onblur = () => { if (inp.value && inp.value !== t) setTimes(times.map((x, n) => (n === i ? inp.value.slice(0, 5) : x))); };
    del.setAttribute('aria-label', `${t} entfernen`); del.onclick = () => setTimes(times.filter((_, n) => n !== i));
    li.append(inp, del); return li;
  }));
}
async function setTimes(list) {
  store.setSetting('times', [...new Set(list)].sort()); renderPush();
  try { await push.sync(); } catch { renderPush('Gespeichert, aber der Dienst ist gerade nicht erreichbar. Die App versucht es beim nächsten Öffnen nochmals.'); }
}
$('p-add').onclick = () => {
  const have = store.settings().times;
  setTimes([...have, ['12:00', '19:00', '07:00', '15:00', '10:00', '20:00', '18:00', '22:00', '08:00'].find((t) => !have.includes(t))]);
};
function pushError(e) {
  if (!navigator.onLine) return 'Du bist offline. Verbinde dich mit dem Internet und versuche es nochmals.';
  if (e.name === 'AbortError') return `Chrome konnte sich nicht beim Push-Dienst von Google anmelden. ${push.isAndroid() ? 'Nimm stattdessen «Über ntfy empfangen».' : 'Versuche es später nochmals.'} (${e.message})`;
  if (e instanceof TypeError) return 'Der Erinnerungsdienst ist nicht erreichbar. Versuche es in ein paar Minuten nochmals.';
  return `Das hat nicht geklappt. (${e.name}: ${e.message})`;
}
async function pushAction(fn, fail) {
  if (pushBusy) return;
  pushBusy = true; renderPush('Einen Moment.');
  let msg; try { msg = await fn(); } catch (e) { console.warn(e); msg = e.name === 'Denied' ? undefined : typeof fail === 'function' ? fail(e) : fail; }
  pushBusy = false; renderPush(msg);
}
$('p-link').onclick = () => pushAction(() => push.connect($('p-url').value), 'Unter dieser Adresse antwortet kein Erinnerungsdienst.');
$('p-toggle').onclick = () => pushAction(push.isOn() ? push.disable : push.enable, pushError);
$('p-ntfy').onclick = () => pushAction(push.enableNtfy, pushError);
$('p-test').onclick = () => pushAction(async () => {
  const { seen } = await push.test();
  if (push.viaNtfy()) return seen ? 'Testnachricht verschickt. Sie sollte innerhalb einer Minute in ntfy ankommen.'
    : 'Testnachricht bereit, aber ntfy ist noch nicht verbunden. Öffne zuerst den Kanal in ntfy, dann erscheint sie dort.';
  return 'Testnachricht verschickt. Sie sollte in wenigen Sekunden ankommen.'; }, 'Die Testnachricht ging nicht raus. Warte kurz und versuche es nochmals.');

async function giveFile(name, type, text) {
  const file = new File([text], name, { type });
  // Auf dem iPhone funktionieren Downloads in installierten Apps nur über das Teilen-Menü.
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = el('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$('s-export').onclick = () => giveFile(`liegestuetze-${today()}.json`, 'application/json', store.exportJson());
$('s-import').onclick = () => $('s-file').click();
$('s-file').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const n = store.importJson(await f.text()); renderSettings(); cloud.syncSoon(0); toast(n === 1 ? '1 Tag übernommen.' : `${n} Tage übernommen.`); }
  catch { toast('Das ist keine Sicherung dieser App.'); }
};
async function refreshOffline() {
  const sw = !!navigator.serviceWorker?.controller, ok = await modelReady().catch(() => false);
  $('s-offline').textContent = ok && sw ? 'Bereit. Alles funktioniert ohne Internet, auch die Kamera.'
    : 'Noch nicht vollständig geladen (rund 20 MB, einmalig).';
  $('s-load').hidden = ok;
}
async function fetchModel() {
  $('s-load').hidden = true;
  try { await loadModel((p) => { $('s-offline').textContent = `Wird geladen: ${Math.round(p * 100)} %`; }); }
  catch { $('s-offline').textContent = 'Laden abgebrochen. Prüfe die Internetverbindung.'; $('s-load').hidden = false; return; }
  refreshOffline();
}
$('s-load').onclick = fetchModel;

/* ---------- Rahmen ---------- */
function render() {
  rendered = today();
  for (const v of ['today', 'year', 'rank', 'settings']) $(`v-${v}`).hidden = v !== view;
  for (const b of document.querySelectorAll('nav button')) b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  ({ today: renderToday, year: renderYear, rank: konto.renderRank, settings: renderSettings })[view]();
}
function go(v) {
  view = v; render(); scrollTo(0, 0);
  if (v === 'year') document.querySelector(`#v-year [data-key="${today()}"]`)?.scrollIntoView({ block: 'center' });
}
for (const b of document.querySelectorAll('nav button')) b.onclick = () => go(b.dataset.view);
$('t-mini').onclick = () => go('year');
$('t-kontobtn').onclick = () => konto.openLogin('login');

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (session) endSession(); push.syncSoon(0); return; }
  if (!$('day').open) { store.reload(); render(); }
  push.syncSoon(0);
});
setInterval(() => { if (rendered !== today() && !session && !$('day').open) { render(); cloud.syncSoon(0); } }, 30000);
addEventListener('storage', () => { store.reload(); if (!session && !$('day').open) render(); });

function installTip() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return;
  const t = $('t-install');
  if (/iPhone|iPad/.test(navigator.userAgent)) {
    t.textContent = 'Als App installieren: in Safari auf «Teilen» tippen, dann «Zum Home-Bildschirm». Mach das vor dem ersten Tag, denn die installierte App hat einen eigenen Speicher.'; t.hidden = false;
  } else if (/Android/.test(navigator.userAgent)) {
    t.textContent = 'Als App installieren: im Chrome-Menü «Zum Startbildschirm hinzufügen» wählen.'; t.hidden = false;
  }
}

cloud.pauseWhile(() => !!session);
cloud.onChange((what) => {
  if (what === 'days') push.syncSoon(0);
  if (session) return;
  // Offene Fenster nicht zurücksetzen, aber mit dem neuen Stand zeigen
  if (what === 'days' && $('day').open) renderDay();
  else if (view === 'today' || (view === 'year' && what === 'days')) render();
});
konto.init({ shown: () => view, go });
mountBar({ isHome: () => view === 'today', inCamera: () => !!session, onSound: () => { if (view === 'settings') renderSettings(); } });
render(); installTip();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(console.error);
  navigator.serviceWorker.ready.then(() => { fetchModel(); push.syncSoon(0); });
  navigator.serviceWorker.addEventListener('controllerchange', refreshOffline);
}
refreshOffline();
