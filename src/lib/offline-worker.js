/* La aplicación solo guarda su propia interfaz y recursos de ejemplo; nunca medios del usuario. */
const scope = new URL(self.registration.scope);
const CACHE_PREFIX = `rewind-shell-${encodeURIComponent(scope.pathname)}-`;
const CACHE_NAME = CACHE_PREFIX + __CACHE_VERSION__;
const FILES = __PRECACHE__;
const absolute = path => new URL(path, scope).href;
const urls = FILES.map(absolute);
const allowed = new Set(urls);
const index = absolute('index.html');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Firefox puede reutilizar una respuesta parcial 206 del vídeo previsualizado.
    // La precarga necesita respuestas completas y no debe reutilizar la caché HTTP.
    try { await cache.addAll(urls.map(url => new Request(url, { cache: 'no-store' }))); }
    catch (error) { await caches.delete(CACHE_NAME); throw error; }
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) await caches.delete(name);
    }
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  const navigation = request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL(index).pathname);
  const key = navigation ? index : request.url;
  if (!navigation && !allowed.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(key)) ?? fetch(request);
  })());
});
