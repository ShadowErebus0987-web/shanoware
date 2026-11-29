// Bump when the SHELL list changes. File contents update on their own (stale-while-revalidate).
const CACHE = 'shanoware-v6';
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
    await c.addAll(SHELL);
    // Precache every game listed so it plays offline after the first visit.
    try {
      const games = await (await fetch('games.json')).json();
      const files = games.flatMap(g => [g.path, g.art, g.cover, ...(g.files || []), ...(g.avatars || []).map(a => a.src)]);
      await c.addAll(files.filter(f => typeof f === 'string'));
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
    const hit = await c.match(key);
    const net = fetch(req).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
    e.waitUntil(net.catch(() => {}));
    if (hit) return hit;
    try { return await net; }
    catch (err) {
      // Offline and never saved: show a friendly page instead of the browser's error.
      if (req.mode === 'navigate') return (await c.match('offline.html')) || Response.error();
      throw err;
    }
  })());
});
