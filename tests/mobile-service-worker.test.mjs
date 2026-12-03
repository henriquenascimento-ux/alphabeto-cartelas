import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';

async function worker(fetchImpl = async () => { throw new TypeError('Failed to fetch'); }) {
  const listeners = new Map();
  const stored = new Map([['unrelated-cache', new Map()], ['alpha-cartelas-shell-v4', new Map()]]);
  const caches = {
    async open(name) {
      if (!stored.has(name)) stored.set(name, new Map());
      return {
        async addAll(paths) { for (const path of paths) stored.get(name).set(path, new Response(path.endsWith('offline.html') ? '<h1>Sem conexão</h1>' : 'icon')); },
        async match(path) { return stored.get(name).get(path)?.clone(); },
      };
    },
    async keys() { return [...stored.keys()]; },
    async delete(name) { return stored.delete(name); },
    async match(path) { for (const cache of stored.values()) if (cache.has(path)) return cache.get(path).clone(); },
  };
  const self = { location: { origin: 'https://app.example' }, addEventListener: (type, callback) => listeners.set(type, callback), skipWaiting() {}, clients: { async claim() {} } };
  vm.runInNewContext(await readFile(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, caches, fetch: fetchImpl, URL, Response });
  async function lifecycle(type) { const waits = []; listeners.get(type)({ waitUntil: promise => waits.push(promise) }); await Promise.all(waits); }
  async function request(path, props = {}) {
    let response;
    listeners.get('fetch')({ request: { url: `https://app.example${path}`, method: 'GET', mode: 'navigate', headers: new Headers(), ...props }, respondWith: promise => { response = promise; } });
    return response === undefined ? null : await response;
  }
  return { lifecycle, request, stored };
}

test('reopening any page without a connection returns a complete offline document', async () => {
  const app = await worker();
  await app.lifecycle('install');
  const response = await app.request('/ficha/123');
  assert.ok(response instanceof Response);
  assert.match(await response.text(), /Sem conexão/);
});

test('activating an update preserves caches owned by unrelated applications', async () => {
  const app = await worker();
  await app.lifecycle('install');
  await app.lifecycle('activate');
  assert.ok(app.stored.has('unrelated-cache'));
  assert.equal(app.stored.has('alpha-cartelas-shell-v4'), false);
});

test('API data, downloads, POST requests and component streams never get an offline HTML response', async () => {
  const app = await worker();
  await app.lifecycle('install');
  assert.equal(await app.request('/api/fichas'), null);
  assert.equal(await app.request('/downloads/alphabeto-1.0.0.apk', { mode: 'cors' }), null);
  assert.equal(await app.request('/', { method: 'POST' }), null);
  assert.equal(await app.request('/', { mode: 'cors', headers: new Headers({ RSC: '1' }) }), null);
});

test('successful navigation always displays the current server response', async () => {
  const app = await worker(async () => new Response('versão atual'));
  await app.lifecycle('install');
  assert.equal(await (await app.request('/')).text(), 'versão atual');
});

test('the offline document can load its logo without a network connection', async () => {
  const app = await worker();
  await app.lifecycle('install');
  const response = await app.request('/pwa-192x192.png?v=20261020-transparent', { mode: 'no-cors' });
  assert.equal(await response.text(), 'icon');
});

test('missing offline cache still gives a valid unavailable response', async () => {
  const app = await worker();
  const response = await app.request('/');
  assert.ok(response instanceof Response);
  assert.equal(response.status, 503);
});
