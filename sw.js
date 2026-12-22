// Bei jeder Änderung an der App VERSION erhöhen, sonst bekommen installierte Handys kein Update.
const VERSION = 5;
const SHELL = `liegestuetz-app-${VERSION}`, MODEL = 'liegestuetz-modell-1';
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest',
  ...['app', 'plan', 'store', 'counter', 'camera', 'sound', 'assets', 'push', 'config'].map((f) => `js/${f}.js`),
  'fonts/onest-latin-400-normal.woff2', 'fonts/onest-latin-600-normal.woff2', 'fonts/onest-latin-800-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Nur eigene Caches löschen: Auf github.io teilen sich alle Projekte eines Kontos den Speicher.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^liegestuetz-(app|modell)-\d+$/.test(k) && k !== SHELL && k !== MODEL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const opt = { ignoreSearch: true };
    const hit = (await (await caches.open(SHELL)).match(e.request, opt)) ?? (await (await caches.open(MODEL)).match(e.request, opt));
    if (hit) return hit;
    if (e.request.mode === 'navigate') return (await (await caches.open(SHELL)).match('index.html')) ?? fetch(e.request);
    return fetch(e.request);
  })());
});

/* Erinnerungen */
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data.json(); } catch { /* ohne Inhalt */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Liegestütze', {
    body: m.body || 'Dein Tagesziel ist noch offen.', icon: 'icons/icon-192.png', tag: 'erinnerung', renotify: true, lang: 'de-CH',
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => {
    const open = cs.find((c) => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
