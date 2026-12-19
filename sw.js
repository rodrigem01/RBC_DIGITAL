// Guarda o programa no aparelho para abrir sem internet.
// Com internet, busca sempre a versão mais nova do index.html.
const CACHE = 'mastertec-rcb-v3';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'inter.woff2', 'jetbrains-mono.woff2',
  'icone-180.png', 'icone-192.png', 'icone-512.png'];

// Leitor da O.S. (arquivos grandes): guardado à parte, quando baixado, e mantido entre versões
const READER_CACHE = 'mastertec-leitor-v1';
const READER = /\/(leitor-[\w-]+\.m?js|por\.traineddata\.gz)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('mastertec-rcb-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    const fresh = fetch('./', { cache: 'no-cache' }).then(async res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      await (await caches.open(CACHE)).put('./', res.clone());
      return res;
    });
    e.waitUntil(fresh.catch(() => {}));
    // Sinal ruim: depois de 3 s abre a cópia guardada
    const slow = new Promise((_, no) => setTimeout(() => no(new Error('lento')), 3000));
    e.respondWith(Promise.race([fresh, slow]).catch(async () => (await caches.open(CACHE)).match('./').then(r => r || fresh)));
    return;
  }
  if (READER.test(new URL(req.url).pathname)) {
    e.respondWith(caches.open(READER_CACHE).then(async c => {
      const hit = await c.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) await c.put(req.url, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(req)).then(r => r || fetch(req)));
});
