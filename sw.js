const CACHE = 'naryad-v11';
const PRECACHE = ['./', './index.html', './config.js', './cloud.js', './manifest.webmanifest', './icon.svg'];
const SDK_HOST = 'www.gstatic.com';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Лишаємо в кеші тільки поточну версію файла (app.js?v=N), старі прибираємо
function prune(cache, url) {
  return cache.keys().then((keys) => Promise.all(keys.filter((k) => {
    const u = new URL(k.url);
    return u.origin === url.origin && u.pathname === url.pathname && u.search !== url.search;
  }).map((k) => cache.delete(k))));
}

// Без мережі віддаємо іншу версію app.js — позначаємо її, щоб сторінка оновилася, щойно з'явиться інтернет
function mark(res, url) {
  if (!url.pathname.endsWith('/app.js')) return res;
  return res.text().then((t) => new Response('window.__stale=1;' + t, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } }));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Перевірка нової версії (?u=…) іде завжди в мережу й не потрапляє в кеш
  if (url.origin === self.location.origin && url.searchParams.has('u')) return;

  // Бібліотеки Firebase мають версію в адресі й не змінюються — беремо з кешу (щоб додаток відкривався без інтернету)
  if (url.host === SDK_HOST && url.pathname.startsWith('/firebasejs/')) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Власні файли: спершу мережа (щоб оновлення було видно одразу), без мережі — кеш
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy).then(() => url.searchParams.has('v') && prune(cache, url))).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        /* спершу точно та сама версія; інша — лише якщо точної немає */
        caches.match(req).then((exact) => exact || caches.match(req, { ignoreSearch: true }).then((c) => c && mark(c, url))).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return Response.error();
        })
      )
  );
});
