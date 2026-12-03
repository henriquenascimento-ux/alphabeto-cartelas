const CACHE_NAME = 'alphabeto-offline-v1';
const OFFLINE_URL = '/offline.html';
const SHELL = [OFFLINE_URL, '/pwa-192x192.png?v=20261020-transparent'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE_NAME &&
      (key.startsWith('alpha-cartelas-shell-') || key.startsWith('alphabeto-offline-'))).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method === 'GET' && url.href === new URL(SHELL[1], self.location.origin).href) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) =>
      await cache.match(SHELL[1]) || fetch(request)));
    return;
  }
  // Keep API data, downloads and component streams on their normal network path.
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      request.mode !== 'navigate' || url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/downloads/') || request.headers.get('RSC') === '1') return;

  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE_NAME);
    return await cache.match(OFFLINE_URL) || new Response(
      '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ALPHABETO</title><h1>Sem conexão</h1><p>Conecte-se à internet e tente novamente.</p><a href="/">Tentar novamente</a></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }));
});
