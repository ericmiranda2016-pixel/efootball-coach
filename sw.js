const CACHE = 'ef-coach-v5';
const ART_CACHE = 'ef-coach-art-v1';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'manifest.json',
  'engine/media.js', 'engine/storage.js', 'engine/budget.js', 'engine/progression.js', 'engine/migrations.js', 'engine/catalog.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== ART_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.hostname === 'boooost.jp') {
    // Arte automática: cache-first no aparelho após o 1º carregamento.
    // Resposta opaca (sem CORS) é cacheável e exibível via <img>.
    e.respondWith(caches.open(ART_CACHE).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const net = await fetch(e.request, { mode: 'no-cors' });
      c.put(e.request, net.clone());
      return net;
    }).catch(() => fetch(e.request)));
    return;
  }
  if (url.pathname.includes('/data/')) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(e.request);
      const net = fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  } else {
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
  }
});
