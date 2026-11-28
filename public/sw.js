const CACHE_NAME = 'haneef-perfumes-v2';
const ASSETS = ['/', '/index.html', '/login.html', '/about.html', '/style.css', '/shared.js', '/products.json', '/manifest.webmanifest', '/logo.jpg'];

self.addEventListener('install', (e) => {
  /* add one by one so a single missing file (e.g. logo.jpg) doesn't stop everything else being cached */
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => Promise.allSettled(ASSETS.map((a) => cache.add(a)))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  /* only same-origin GETs; never cache the API or the admin page (it contains customer data) */
  if (e.request.method !== 'GET' || url.origin !== self.location.origin ||
      url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || Response.error()))
  );
});
