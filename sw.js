// eFootball Coach — atualização confiável (22/12/2026)
// Regras: shell e dados SEMPRE network-first (revalidando HTTP cache);
// cache é só fallback offline. Nunca apaga IndexedDB (elenco/fichas/fotos).
const CACHE = 'ef-coach-v171';
const ART_CACHE = 'ef-coach-art-v1';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/patch.css', 'js/app.js', 'js/ui/refresh.js', 'js/ui/ferramentas.js', 'js/ui/elenco.js', 'js/ui/home.js', 'js/ui/time.js', 'js/ui/ficha.js', 'js/textos.js', 'js/util.js', 'manifest.json',
  'engine/media.js', 'engine/storage.js', 'engine/budget.js', 'engine/progression.js', 'engine/migrations.js', 'engine/catalog.js',
  'engine/coach.js','engine/roles.js', 'engine/lineup.js', 'engine/position-rating.js', 'engine/discovery.js', 'engine/boosters.js', 'engine/club.js', 'engine/managers.js', 'engine/diagnosis.js','engine/style-registry.js','engine/readiness.js','engine/coach-ai.js','engine/slot-flag.js','engine/impeto-view.js','engine/meters.js','engine/body-specs.js','engine/squad-insert.js','engine/coach-facts.js','engine/squad-import.js','engine/print-reader.js', 'icons/efutcoach-crest.svg'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(SHELL))
  // Sem skipWaiting aqui: o SW novo espera e a página mostra
  // "Nova versão disponível — toque para atualizar".
));
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== ART_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.hostname === 'boooost.jp') {
    // Arte automática: cache-first no aparelho após o 1º carregamento
    // (resposta opaca). .152: timeout de 5s e teto de 150 entradas
    // (apaga as mais antigas) p/ nao estourar cota no Safari iOS.
    e.respondWith(caches.open(ART_CACHE).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      try {
        const net = await fetch(e.request, { mode: 'no-cors', signal: ctrl.signal });
        await c.put(e.request, net.clone());
        // keys() vem em ordem de insercao; excedente sai do inicio.
        // So arte conta pro teto: o OCR (jsdelivr) divide o cache e
        // nao pode ser despejado por carta nova.
        const keys = (await c.keys()).filter(k => new URL(k.url).hostname === 'boooost.jp');
        for (let i = 0; i < keys.length - 150; i++) await c.delete(keys[i]);
        return net;
      } finally { clearTimeout(timer); }
    }).catch(() => fetch(e.request)));
    return;
  }
  if (url.hostname === 'supabase.efootball.cz') {
    // .167 Fotos de tecnico: cache-first so com CORS. Sem CORS nao guarda
    // (resposta opaca pesa na cota que o IndexedDB do elenco tambem usa).
    e.respondWith(caches.open(ART_CACHE).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      try {
        const net = await fetch(e.request.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (net.ok) await c.put(e.request, net.clone()).catch(() => {});
        if (net.ok) return net;
      } catch {}
      return fetch(e.request);
    }));
    return;
  }
  if (url.hostname === 'cdn.jsdelivr.net') {
    // OCR (Tesseract): cache-first apos o 1o uso online; leitura do
    // print passa a funcionar offline. Sem o 1o download, nao inventa.
    e.respondWith(caches.open(ART_CACHE).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const net = await fetch(e.request);
      if (net.ok) c.put(e.request, net.clone());
      return net;
    }));
    return;
  }
  if (url.origin === self.location.origin) {
    // Network-first com revalidação: publicação nova aparece na abertura,
    // sem ficar preso em shell/dados antigos; offline cai para o cache.
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' }).then(r => {
        if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return r;
      }).catch(async () => (await caches.match(e.request)) || caches.match('index.html'))
    );
  }
});
