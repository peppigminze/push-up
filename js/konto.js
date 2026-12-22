// Oberfläche für Konto, Rangliste und Freunde.
import { $, el, num, button, toast } from './ui.js';
import * as cloud from './cloud.js';
import { goalOf, keyOf } from './plan.js';

const st = cloud.state;
let scope = 'all', shown = () => false, mode = 'login', seq = 0, prefill = '';
const days = (n) => (n === 1 ? '1 Tag' : `${num(n)} Tage`);
const pushups = (n) => (n === 1 ? '1 Liegestütz' : `${num(n)} Liegestütze`);

/* ---------- Anmelden ---------- */
const FORM = {
  login: { title: 'Anmelden', go: 'Anmelden', other: 'Neues Konto erstellen', to: 'signup', text: 'Mit deinem peppigminze-Konto, zum Beispiel von NEXUS oder GAINFORGE.' },
  signup: { title: 'Konto erstellen', go: 'Konto erstellen', other: 'Ich habe schon ein Konto', to: 'login', text: 'Ein Konto für alle Apps auf peppigminze.com.' },
  name: { title: 'Benutzername wählen', go: 'Speichern', text: 'Dein Konto hat noch keinen Benutzernamen. Er gilt für alle peppigminze-Apps und lässt sich später nicht ändern.' },
  remove: { title: 'Konto löschen', go: 'Konto endgültig löschen', text: 'Damit verschwindet dein peppigminze-Konto für alle Apps auf peppigminze.com, samt Benutzername, Freunden und Ranglisten-Eintrag. In anderen Apps kommst du nicht mehr an deine Online-Daten. Der Stand auf diesem Handy bleibt. Gib zur Bestätigung dein Passwort ein.' },
};
function say(text, bad) { $('l-msg').textContent = text; $('l-msg').classList.toggle('bad', !!bad); }
function setMode(m) {
  mode = m; const f = FORM[m];
  $('l-title').textContent = f.title; $('l-text').textContent = f.text; $('l-go').textContent = f.go; $('l-go').className = m === 'remove' ? 'btn danger' : 'btn main';
  $('l-other').hidden = !f.other; $('l-other').textContent = f.other ?? '';
  $('l-forgot').hidden = m !== 'login';
  $('l-privacy').hidden = m !== 'signup';
  for (const [id, on] of [['email', m === 'login' || m === 'signup'], ['pw', m !== 'name'], ['name', m === 'signup' || m === 'name']]) { $(`l-${id}`).parentElement.hidden = !on; $(`l-${id}`).required = on; }
  $('l-pw').autocomplete = m === 'signup' ? 'new-password' : 'current-password'; $('l-pw').value = '';
  say('');
}
export function openLogin(m = 'login') {
  setMode(m); $('login').showModal();
  $(m === 'name' ? 'l-name' : m === 'remove' ? 'l-pw' : 'l-email').focus();
  if (m === 'login' || m === 'signup') cloud.connect();
}
$('l-other').onclick = () => setMode(FORM[mode].to);
$('l-close').onclick = () => $('login').close();
$('login').onclick = (e) => { if (e.target === $('login')) $('login').close(); };
$('login').onclose = () => { $('l-pw').value = ''; };
$('l-forgot').onclick = async () => {
  const mail = $('l-email').value.trim();
  if (!mail) { say('Gib zuerst deine E-Mail-Adresse ein.', true); $('l-email').focus(); return; }
  try { await cloud.resetPassword(mail); say('Wir haben dir eine E-Mail zum Zurücksetzen geschickt.'); } catch (e) { say(cloud.errorText(e), true); }
};
$('l-form').onsubmit = async (e) => {
  e.preventDefault();
  const v = (id) => $(`l-${id}`).value, m = mode;
  $('l-go').disabled = true; say('Einen Moment.');
  try {
    if (m === 'login') await cloud.signIn(v('email'), v('pw'));
    else if (m === 'signup') await cloud.signUp(v('email'), v('pw'), v('name'));
    else if (m === 'name') await cloud.claim(v('name'));
    else await cloud.deleteAccount(v('pw'));
    $('login').close();
    if (st.status === 'noname') openLogin('name');
    if (m === 'remove') toast('Dein Konto ist gelöscht.');
  } catch (err) { say(cloud.errorText(err), true); } finally { $('l-go').disabled = false; }
};

/* ---------- Block in den Optionen ---------- */
async function act(b, fn, done) {
  b.disabled = true;
  try { await fn(); if (done) toast(done); return true; } catch (e) { toast(cloud.errorText(e)); return false; } finally { b.disabled = false; }
}
/** Zweimal tippen statt Rückfrage-Fenster */
function twice(cls, text, sure, fn) {
  const b = button(cls, text, () => {
    if (b.dataset.sure) { fn(b); return; }
    b.dataset.sure = 1; b.textContent = sure;
    setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 5000);
  });
  return b;
}
export function renderKonto() {
  const text = $('k-text'), row = $('k-row'), more = $('k-more');
  more.hidden = st.status !== 'in';
  const buttons = [];
  if (st.status === 'in') {
    text.replaceChildren('Angemeldet als ', el('b', '', st.name), `. ${st.busy ? 'Wird abgeglichen.' : st.error ? st.error : st.at ? `Abgeglichen um ${new Date(st.at).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}.` : ''}`);
    const now = button('btn', 'Jetzt abgleichen', () => cloud.sync()); now.disabled = st.busy;
    buttons.push(now, button('btn', 'Abmelden', (e) => act(e.currentTarget, cloud.signOut, 'Abgemeldet. Dein Stand bleibt auf diesem Handy.')));
  } else if (st.status === 'noname') {
    text.textContent = 'Fast fertig: Wähl noch einen Benutzernamen.';
    buttons.push(button('btn main', 'Benutzername wählen', () => openLogin('name')), button('btn', 'Abmelden', (e) => act(e.currentTarget, cloud.signOut)));
  } else if (st.status === 'loading') text.textContent = `Konto wird verbunden${st.name ? ` (${st.name})` : ''}.`;
  else if (st.status === 'offline') {
    text.textContent = 'Das Konto ist gerade nicht erreichbar. Du kannst normal weitertrainieren, abgeglichen wird später.';
    buttons.push(button('btn', 'Nochmals versuchen', () => cloud.connect()));
  } else {
    text.textContent = 'Mit einem Konto ist dein Stand auf allen Geräten gleich, und du kannst dich mit Freunden messen. Ohne Konto bleibt alles nur auf diesem Handy.';
    buttons.push(button('btn main', 'Anmelden', () => openLogin('login')), button('btn', 'Konto erstellen', () => openLogin('signup')));
  }
  row.replaceChildren(...buttons);
}
$('k-wipe').replaceWith(Object.assign(twice('btn', 'Online-Daten löschen', 'Wirklich löschen', (b) => act(b, cloud.deleteData, 'Online-Daten gelöscht. Dein Stand bleibt auf diesem Handy.')), { id: 'k-wipe' }));
$('k-remove').onclick = () => openLogin('remove');

/* ---------- Rangliste ---------- */
export function setScope(s) { scope = s; document.querySelector(`input[name=scope][value=${s}]`).checked = true; }
for (const i of document.querySelectorAll('input[name=scope]')) i.onchange = () => { scope = i.value; renderRank(); };

function entry(r, i, mine, friend) {
  const li = el('li', mine ? 'me' : ''), who = el('div', 'who');
  li.append(el('span', 'pos', i == null ? '–' : i + 1), who, el('span', 'score', num(r.days)));
  li.lastChild.append(el('small', '', r.days === 1 ? 'Tag' : 'Tage'));
  who.append(el('b', '', r.name + (mine ? ' (du)' : '')));
  const facts = [pushups(r.total)];
  if (r.hand) facts.push(`${days(r.hand)} nur von Hand`);
  who.append(el('span', '', facts.join(', ')));
  if (friend) {
    const key = keyOf(new Date()), goal = goalOf(key), n = r.day === key ? r.today : 0;
    if (key >= '2027-01-01') who.append(el('span', n >= goal ? 'today ok' : 'today', n >= goal ? 'Heute geschafft' : n ? `Heute ${num(n)} von ${num(goal)}` : 'Heute noch offen'));
  }
  return li;
}
function gate() {
  const g = $('r-gate'); g.replaceChildren(); g.hidden = false;
  if (st.status === 'loading') { g.append(el('p', 'help', 'Konto wird verbunden.')); return; }
  if (st.status === 'noname') { g.append(el('p', '', 'Wähl zuerst einen Benutzernamen.'), button('btn main', 'Benutzername wählen', () => openLogin('name'))); return; }
  g.append(el('p', '', scope === 'friends' ? 'Mit einem Konto siehst du, wer von deinen Freunden heute schon fertig ist.' : 'Mit einem Konto trittst du gegen alle an. Zuschauen geht auch ohne.'));
  const row = el('div', 'row');
  row.append(button('btn main', 'Anmelden', () => openLogin('login')), button('btn', 'Konto erstellen', () => openLogin('signup')));
  g.append(row);
}
export function renderRank() {
  const my = ++seq, isIn = cloud.signedIn(), f = scope === 'friends';
  $('r-gate').hidden = isIn; if (!isIn) gate();
  $('r-join').hidden = f || !isIn; $('r-friends').hidden = !f || !isIn;
  $('r-intro').textContent = f ? 'Nur bestätigte Freunde sehen deinen Stand, auch den von heute.' : 'Es zählen Tage, die die Kamera belegt hat. Bei Gleichstand entscheiden die Liegestütze.';
  if (isIn) {
    $('r-jointext').textContent = st.joined ? 'Du bist dabei. Alle sehen deinen Benutzernamen, deine Tage und deine Liegestütze.' : 'Du bist noch nicht dabei. Machst du mit, sehen alle deinen Benutzernamen, deine Tage und deine Liegestütze.';
    $('r-joinbtn').textContent = st.joined ? 'Austreten' : 'Mitmachen'; $('r-joinbtn').className = st.joined ? 'btn' : 'btn main';
    $('r-myname').textContent = st.name;
  }
  if (f ? isIn : true) load(my, f); else { $('r-list').replaceChildren(); $('r-note').textContent = ''; }
}
async function load(my, f) {
  const list = $('r-list'), note = $('r-note');
  if (list.dataset.scope !== scope) { list.replaceChildren(); $('r-requests').replaceChildren(); list.dataset.scope = scope; }
  if (!list.children.length) note.textContent = 'Wird geladen.';
  try {
    const mine = cloud.me();
    if (f) {
      const { rows, asked, sent } = await cloud.friends();
      if (my !== seq) return;
      $('r-requests').replaceChildren(
        ...asked.map((x) => person(x, `${x.name} möchte sich mit dir messen.`, [['btn main', 'Annehmen', () => cloud.accept(x.id)], ['btn', 'Ablehnen', () => cloud.unfriend(x.id)]])),
        ...sent.map((x) => person(x, `Anfrage an ${x.name} ist offen.`, [['btn', 'Zurückziehen', () => cloud.unfriend(x.id)]])));
      const all = [...rows, mine].sort((a, b) => b.days - a.days || b.total - a.total || a.name.localeCompare(b.name));
      list.replaceChildren(...all.map((r, i) => {
        const li = entry(r, i, r.uid === mine.uid, true);
        if (r.id) li.append(twice('btn small', 'Entfernen', 'Sicher?', (b) => act(b, () => cloud.unfriend(r.id), `${r.name} ist entfernt.`).then(renderRank)));
        return li;
      }));
      note.textContent = rows.length ? '' : 'Du hast hier noch keine Freunde. Schick jemandem deinen Link oder frag einen Benutzernamen an. Freunde gelten für alle peppigminze-Apps.';
    } else {
      const rows = await cloud.top(50);
      if (my !== seq) return;
      const inside = rows.some((r) => r.uid === mine.uid);
      list.replaceChildren(...rows.map((r, i) => entry(r, i, r.uid === mine.uid)));
      if (st.joined && !inside && rows.length) list.append(entry(mine, null, true));
      note.textContent = rows.length ? '' : 'Noch ist niemand dabei.';
    }
  } catch (e) { if (my === seq) { note.textContent = cloud.errorText(e); } }
}
function person(x, text, actions) {
  const li = el('li'), row = el('div', 'row');
  row.append(...actions.map(([cls, label, fn]) => button(cls, label, (e) => act(e.currentTarget, fn).then(renderRank))));
  li.append(el('p', '', text), row); return li;
}
$('r-joinbtn').onclick = (e) => act(e.currentTarget, st.joined ? cloud.leave : cloud.join).then(renderRank);
$('r-ask').onsubmit = async (e) => {
  e.preventDefault();
  const inp = $('r-name'), b = e.submitter ?? $('r-askbtn'); let res;
  if (await act(b, async () => { res = await cloud.ask(inp.value); })) {
    toast(res === 'friends' ? `${inp.value.trim()} und du seid jetzt befreundet.` : 'Anfrage geschickt.'); inp.value = ''; renderRank();
  }
};
$('r-share').onclick = async () => {
  const url = `${location.origin}${location.pathname}?freund=${encodeURIComponent(st.name)}`;
  const data = { title: 'Liegestütz-Jahr', text: `Jeden Tag ein Liegestütz mehr. Machst du mit? Ich bin «${st.name}».`, url };
  try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(url); toast('Link kopiert.'); } } catch (e) { if (e.name !== 'AbortError') toast(url); }
};

/** @param opts.shown Name der offenen Ansicht, @param opts.go Ansicht wechseln */
export function init(opts) {
  shown = opts.shown;
  cloud.onChange((what) => {
    if (what === 'adopted') toast('Dein bisheriger Stand ist jetzt in deinem Konto.');
    if (what === 'state' && st.status === 'noname' && !$('login').open) openLogin('name');
    if (shown() === 'settings') renderKonto();
    if (shown() === 'rank' && (what === 'rank' || sig() !== last)) renderRank();
    last = sig();
    if (st.status === 'in' && prefill) { setScope('friends'); $('r-name').value = prefill; prefill = ''; opts.go('rank'); }
  });
  // Einladungslink: ?freund=name
  const q = new URLSearchParams(location.search), name = (q.get('freund') ?? '').toLowerCase();
  if (/^[a-z0-9._-]{3,24}$/.test(name)) {
    prefill = name; q.delete('freund'); history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : ''));
    setScope('friends');
    if (!cloud.started()) opts.go('rank');
  }
}
const sig = () => `${st.status}|${st.name}|${st.joined}`;
let last = sig();
