/* Recall - offline helper (service worker).
   It keeps the PROGRAM available when there is no connection. It never touches the question bank or your
   progress (those are in the device's own storage), and it never handles requests to other sites (cloud sync). */
const CACHE = 'recall-shell-2026-12-26.e4e066';
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('recall-shell-') === 0 && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* the program page: the newest version when there is a connection, the saved one otherwise */
async function page(url) {
  const cache = await caches.open(CACHE);
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(url, { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    await cache.put('./', r.clone());
    return r;
  } catch (err) {
    const hit = await cache.match('./');
    if (hit) return hit;
    throw err;
  }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || url.pathname.indexOf(scope.pathname) !== 0) return;
  const rel = url.pathname.slice(scope.pathname.length);
  if (rel === '' || rel === 'index.html') { e.respondWith(page(scope.href)); return; }
  if (SHELL.indexOf(rel) >= 0) e.respondWith(caches.open(CACHE).then(c => c.match(rel)).then(r => r || fetch(req)));
  /* anything else in the folder (a bank file placed next to the program, for instance) goes straight to the network */
});
