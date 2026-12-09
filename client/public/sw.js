// Minimal service worker: caches the app shell and static assets so repeat visits load fast and the
// shell opens offline. API calls are never cached (stock and prices must be live).
const CACHE = 'hh-shell-v1';
const SHELL = ['/', '/favicon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api') || url.pathname.startsWith('/uploads')) return;

  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.match('/')));
    return;
  }
  // Hashed build assets: cache-first.
  e.respondWith(
    caches.match(request).then(
      (hit) => hit || fetch(request).then((res) => {
        if (res.ok && url.pathname.startsWith('/assets/')) caches.open(CACHE).then((c) => c.put(request, res.clone()));
        return res;
      })
    )
  );
});
