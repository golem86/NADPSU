const CACHE = 'naryad-v11';
const PRECACHE = ['./', './manifest.webmanifest?v=254', './icon-192.png?v=254'];
const SDK_HOST = 'www.gstatic.com';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precache().catch(() => {}));
});

// Після першого ж відвідування сайт має відкриватися без інтернету: беремо саме ті версії
// файлів (?v=N), які вказано на сторінці, і бібліотеки, які підключає cloud.js
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'no-cache' })));
  const html = await (await cache.match('./')).text();
  const own = html.match(/[a-z]+\.js\?v=\d+/g) || [];
  await cache.addAll(own.map((u) => new Request('./' + u, { cache: 'no-cache' })));
  const cloud = own.find((u) => u.startsWith('cloud.js'));
  const code = cloud ? await (await cache.match('./' + cloud)).text() : '';
  const ver = (code.match(/\bV\s*=\s*['"]([\d.]+)['"]/) || [])[1];
  if (ver) {
    const libs = [...new Set(code.match(/firebase-[a-z-]+\.js/g) || [])];
    await cache.addAll(libs.map((f) => 'https://' + SDK_HOST + '/firebasejs/' + ver + '/' + f));
  }
}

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
          if (req.mode === 'navigate') return caches.match('./');
          return Response.error();
        })
      )
  );
});
