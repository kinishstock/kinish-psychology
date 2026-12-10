// Офлайн-кэш демо: оболочка сайта открывается без сети. Сначала сеть, при ошибке — кэш.
// Внешние шрифты и сторонние запросы не кэшируются.
const CACHE = 'kp-demo-v64'; // при смене js/данных поднимать номер: иначе браузер отдаёт старые файлы
const SHELL = ['/', '/index.html', '/css/styles.css', '/manifest.webmanifest', '/img/dr-kinish-logo.png', '/img/dr-kinish-icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html'))),
  );
});
