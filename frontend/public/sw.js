/* Lentera service worker sederhana untuk PWA (app shell + aset statis).
 * Permintaan API dan lintas-origin tidak di-cache agar data selalu segar. */
const CACHE = 'lentera-shell-v1';
const SCOPE = self.registration.scope;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const isCacheable = (url) =>
  url.pathname.includes('/assets/') ||
  /\.(?:png|jpe?g|svg|webp|gif|ico|woff2?|css|js|webmanifest)$/i.test(url.pathname);

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(SCOPE);
        return cached || caches.match(`${SCOPE}index.html`) || Response.error();
      }),
    );
    return;
  }

  if (!isCacheable(url)) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
