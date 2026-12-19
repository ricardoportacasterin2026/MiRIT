/* Guarda la app en el dispositivo para que abra sin internet.
   Con internet busca la versión nueva; sin internet usa la guardada. */
const CACHE = 'miper-v1';
const APP = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    // Página: primero internet (máx. 4 s), si no hay, la copia guardada.
    e.respondWith(timeout(fetch(req), 4000).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put('./index.html', c)); }
      return r;
    }).catch(() => caches.match('./index.html', {ignoreSearch: true})));
    return;
  }
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // Archivos e íconos/tipografías: la copia guardada al instante y se actualiza en segundo plano.
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
