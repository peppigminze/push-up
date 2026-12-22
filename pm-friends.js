/* =====================================================================
   pm-friends.js 1.0.0 — Freunde für alle peppigminze-Apps
   ---------------------------------------------------------------------
   Baut auf pm-cloud.js auf und wird wie pm-kit.js byte-gleich in jede App
   kopiert. Quelle: peppigminze.com/shared/. Nur Daten, keine Oberfläche:
   Jede App zeichnet ihre Freundesliste selbst.

     <script src="pm-cloud.js"></script>
     <script src="pm-friends.js"></script>
     const cloud = await PMCloud.init({ app: 'meine-app' });
     const fr = await PMFriends.init({ cloud });
     const { friends, asked, sent } = await fr.list();   // je [{ id, uid, name }]
     fr.watch(({ friends, asked, sent }) => …);          // live, gibt eine Stopp-Funktion zurück
     await fr.ask('anna');        // 'sent' oder 'friends' (die Gegenanfrage lag schon da)
     await fr.accept(id);         // Anfrage annehmen
     await fr.remove(id);         // ablehnen, zurückziehen oder Freundschaft beenden
     await fr.removeAll();        // vor cloud.deleteAccount() aufrufen
     fr.errorText(e);             // Meldung auf Deutsch (Schweiz)

   Eine Freundschaft gilt für alle Apps und liegt unter friends/{a_b}:
     { users: [a, b], names: { a: handle, b: handle }, from, ok, at }   mit a < b (UIDs)
   Will eine App Freunden etwas zeigen, prüft sie in firestore.rules areFriends(uid1, uid2).
   Namen immer mit textContent einsetzen.
   ===================================================================== */
(function () {
'use strict';
const SDK = 'https://www.gstatic.com/firebasejs/12.19.0/';   // gleiche Version wie pm-cloud.js
const HANDLE_RE = /^[a-z0-9._-]{3,24}$/, MAX = 100;
const own = (code, message) => Object.assign(new Error(message), { code, own: true });
/* Ohne Verbindung warten Schreibzugriffe von Firestore ewig. */
const soon = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(own('timeout', 'Keine Antwort. Prüfe dein Internet.')), 15000); })]).finally(() => clearTimeout(t)); };

async function init({ cloud } = {}) {
  if (!cloud) throw new Error('PMFriends.init: cloud fehlt (PMCloud.init zuerst aufrufen)');
  const [{ getApp }, F] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]);
  const db = F.getFirestore(getApp('pm-cloud'));
  const need = () => { if (!cloud.user) throw own('not-signed-in', 'Du bist nicht angemeldet.'); return cloud.user.uid; };
  const ref = id => F.doc(db, 'friends', id);
  const mine = uid => F.query(F.collection(db, 'friends'), F.where('users', 'array-contains', uid), F.limit(MAX));
  const sort = (uid, docs) => {
    const all = docs.map(d => {
      const v = d.data(), other = v.users.find(u => u !== uid);
      return { id: d.id, uid: other, name: String((v.names || {})[other] || '?').slice(0, 24), ok: v.ok === true, mine: v.from === uid };
    }).sort((a, b) => a.name.localeCompare(b.name));
    const pick = f => all.filter(f).map(({ id, uid, name }) => ({ id, uid, name }));
    return { friends: pick(x => x.ok), asked: pick(x => !x.ok && !x.mine), sent: pick(x => !x.ok && x.mine) };
  };
  const api = {
    async list() { const uid = need(); return sort(uid, (await soon(F.getDocs(mine(uid)))).docs); },
    watch(cb, onError) { const uid = need(); return F.onSnapshot(mine(uid), qs => cb(sort(uid, qs.docs)), e => { if (onError) onError(e); }); },
    async ask(text) {
      const uid = need(), name = String(text || '').trim().toLowerCase().replace(/^@/, '');
      if (!HANDLE_RE.test(name)) throw own('handle-invalid', 'Ein Benutzername hat 3 bis 24 Zeichen: a–z, 0–9, Punkt, Strich, Unterstrich.');
      const me = await soon(cloud.profile());
      if (!me) throw own('no-profile', 'Wähl zuerst einen Benutzernamen.');
      if (name === me.handle) throw own('self', 'Das bist du selbst.');
      const other = ((await soon(F.getDoc(F.doc(db, 'handles', name)))).data() || {}).uid;
      if (!other) throw own('unknown', `Es gibt kein Konto mit dem Namen «${name}».`);
      const users = uid < other ? [uid, other] : [other, uid], id = users.join('_'), old = (await soon(F.getDoc(ref(id)))).data();
      if (old && old.ok) throw own('already', `${name} und du seid schon befreundet.`);
      if (old && old.from === uid) throw own('pending', `Deine Anfrage an ${name} ist noch offen.`);
      if (old) { await api.accept(id); return 'friends'; }
      await soon(F.setDoc(ref(id), { users, names: { [uid]: me.handle, [other]: name }, from: uid, ok: false, at: F.serverTimestamp() }));
      return 'sent';
    },
    accept(id) { return soon(F.updateDoc(ref(id), { ok: true })); },
    remove(id) { return soon(F.deleteDoc(ref(id))); },
    async removeAll() {
      const uid = need();
      for (;;) {
        const docs = (await soon(F.getDocs(mine(uid)))).docs;
        await soon(Promise.all(docs.map(d => F.deleteDoc(d.ref))));
        if (docs.length < MAX) return;
      }
    },
    errorText(e) { return e && e.own ? e.message : cloud.errorText(e); }
  };
  return api;
}

window.PMFriends = { init, version: '1.0.0' };
})();
