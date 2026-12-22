// Bei jeder Änderung an der App VERSION erhöhen, sonst bekommen installierte Handys kein Update.
const VERSION = 2;
const SHELL = `liegestuetz-app-${VERSION}`, MODEL = 'liegestuetz-modell-1';
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest',
  ...['app', 'plan', 'store', 'counter', 'camera', 'sound', 'assets', 'calendar'].map((f) => `js/${f}.js`),
  'fonts/archivo-latin-400-normal.woff2', 'fonts/archivo-latin-600-normal.woff2', 'fonts/archivo-black-latin-400-normal.woff2', 'icons/boden.png',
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
