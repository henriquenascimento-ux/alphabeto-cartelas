import assert from 'node:assert/strict';
import test from 'node:test';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const { TAB_PATHS } = moduleLoader()('../ui/src/utils/appRoutes.ts');
const { default: worker } = await import('../dist/server/index.js');
const env = { ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };
test('every menu address and palette detail can be loaded directly from the server', async () => {
  for (const path of [...Object.values(TAB_PATHS), '/cartelas/cartela-01', '/instalar']) {
    const response = await worker.fetch(new Request(`https://alpha.test${path}`, { headers: { accept: 'text/html' } }), env, context);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.match(await response.text(), /ALPHABETO/);
  }
});
test('unrecognized menu paths remain real 404 responses', async () => {
  const response = await worker.fetch(new Request('https://alpha.test/nao-existe', { headers: { accept: 'text/html' } }), env, context);
  assert.equal(response.status, 404);
});
