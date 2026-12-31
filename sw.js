/* EvoluGym Professional 2.0 (0.1-R245) — Service Worker Offline-First Seguro */
const CACHE_PREFIX = 'evolugym-';
const CACHE_NAME = 'evolugym-r245-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS.map(asset => new Request(new URL(asset, self.registration.scope), {cache: "reload"}))))
  );
  // Não força skipWaiting imediato se houver aba com treino ativo; aguarda mensagem SKIP_WAITING
});

self.addEventListener('message', (event) => {
  if (event.data && (event.data.type === 'SKIP_WAITING' || event.data.type === 'EG_ACTIVATE')) {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  // Remove exclusivamente caches antigos do próprio EvoluGym (nunca de outros aplicativos)
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // A versão ativa só lê o próprio cache; navegação tem fallback, outros
  // recursos nunca recebem HTML falso nem são armazenados indiscriminadamente.
  const scoped = new Set(CORE_ASSETS.map(asset => new URL(asset, self.registration.scope).href));
  if (event.request.mode !== 'navigate' && !scoped.has(url.href)) return;
  event.respondWith(caches.open(CACHE_NAME).then(async cache => {
    if (event.request.mode === 'navigate') {
      return (await cache.match('./index.html')) || fetch(event.request);
    }
    return (await cache.match(event.request)) || fetch(event.request);
  }));
});
