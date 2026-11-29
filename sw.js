// Bump when the SHELL list changes. Online, every file comes fresh from the site; the cache is for offline.
const CACHE = 'shanoware-v7';
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'errlog.js', 'games.json', 'news.json', 'manifest.webmanifest',
  'terms.html', 'privacy.html', 'offline.html', 'cloud.js', 'firebase-config.js',
  'vendor/firebase-13.1.0/firebase-app.js', 'vendor/firebase-13.1.0/firebase-auth.js', 'vendor/firebase-13.1.0/firebase-firestore-lite.js',
  'fonts/silkscreen-400.woff2', 'fonts/silkscreen-700.woff2',
  'fonts/pixelify-400.woff2', 'fonts/pixelify-700.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png', 'icons/cartridge.svg', 'icons/flame.svg'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))); // never fill it from a stale browser copy
    // Precache every game listed so it plays offline after the first visit.
    try {
      const games = await (await fetch('games.json')).json();
      const files = games.flatMap(g => [g.path, g.art, g.cover, ...(g.files || []), ...(g.avatars || []).map(a => a.src)]);
      await c.addAll(files.filter(f => typeof f === 'string').map(u => new Request(u, { cache: 'reload' })));
    } catch (err) { /* a broken game entry must not block the launcher */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = new URL(req.url); key.search = ''; key.hash = ''; // ?slot=2 shares one cached copy
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    // Network first (checked with the site, so updates show at once); the saved copy only when offline.
    try {
      const r = await fetch(req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache' }) : new Request(req, { cache: 'no-cache' }));
      if (r.ok) e.waitUntil(c.put(key, r.clone()));
      return r;
    } catch (err) {
      const hit = await c.match(key);
      if (hit) return hit;
      // Offline and never saved: show a friendly page instead of the browser's error.
      if (req.mode === 'navigate') return (await c.match('offline.html')) || Response.error();
      throw err;
    }
  })());
});
