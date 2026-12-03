import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { createHmac, randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { Miniflare } from 'miniflare';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const storage = new Miniflare({ modules: true, script: 'export default { fetch() { return new Response("ok"); } };', d1Databases: ['DB'], r2Buckets: ['BUCKET'] });
after(() => storage.dispose());
const db = await storage.getD1Database('DB'); const bucket = await storage.getR2Bucket('BUCKET');
for (const name of (await readdir(new URL('../drizzle/', import.meta.url))).filter(name => name.endsWith('.sql')).sort()) {
  const migration = await readFile(new URL(`../drizzle/${name}`, import.meta.url), 'utf8');
  for (const statement of migration.split('--> statement-breakpoint').map(sql => sql.trim()).filter(Boolean)) await db.prepare(statement).run();
}
const { default: worker } = await import('../dist/server/index.js');
const model = moduleLoader()('../ui/src/utils/fluxoFicha.ts');
const secret = randomUUID(); const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600, nonce: randomUUID() })).toString('base64url');
const cookie = `alpha_cartelas_edit_session=${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
const headers = { cookie, origin: 'https://alpha.test' };
// Miniflare's RPC proxy cannot transport a native Node Headers argument to
// R2Object.writeHttpMetadata. Adapt that one native method at the test boundary;
// all reads, writes, streams and metadata still come from the real R2 binding.
const runtimeBucket = {
  head: key => bucket.head(key),
  put: (...args) => bucket.put(...args),
  async get(key) {
    const object = await bucket.get(key); if (!object) return null;
    return { body: object.body, httpEtag: object.httpEtag, writeHttpMetadata(headers) { if (object.httpMetadata?.contentType) headers.set('Content-Type', object.httpMetadata.contentType); } };
  },
};
const env = { DB: db, BUCKET: runtimeBucket, EDIT_SESSION_SECRET: secret, ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };
const request = (path, options = {}) => worker.fetch(new Request(`https://alpha.test${path}`, options), env, context);

test('the production worker stores shared prompts, Tendências records and their real images', async () => {
  const prompt = await request('/api/prompts', { method: 'POST', headers, body: JSON.stringify({ id: 'prompt-worker', title: 'Estampa', category: 'Infantil', text: 'Flores pequenas', expectedUpdatedAt: null }) });
  assert.equal(prompt.status, 200); assert.equal((await (await request('/api/prompts')).json()).entries[0].text, 'Flores pequenas');
  const form = new FormData(); const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAt8AAAAASUVORK5CYII=', 'base64'); form.set('image', new File([bytes], 'estampa.png', { type: 'image/png' }));
  const upload = await request('/api/tendencias/assets', { method: 'POST', headers, body: form }); assert.equal(upload.status, 200); const image = await upload.json();
  assert.deepEqual(Buffer.from(await (await request(image.url)).arrayBuffer()), bytes);
  const trend = await request('/api/tendencias', { method: 'POST', headers, body: JSON.stringify({ kind: 'analises', entries: [{ id: 'an-worker', nomeEstampa: 'Floral', imagemUrl: image.url }], expectedUpdatedAt: null }) });
  assert.equal(trend.status, 200); assert.equal((await (await request('/api/tendencias?kind=analises')).json()).entries[0].imagemUrl, image.url);
});

test('the production worker stores, reopens and deletes a complete reference using real D1 and R2 bindings', async () => {
  assert.equal((await request('/api/fluxo-fichas', { method: 'POST' })).status, 401);
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAt8AAAAASUVORK5CYII=', 'base64');
  const form = new FormData(); form.set('id', 'fluxo-worker'); form.set('image', new File([bytes], 'foto.png', { type: 'image/png' }));
  const imageResponse = await request('/api/fluxo-fichas/assets', { method: 'POST', headers, body: form });
  assert.equal(imageResponse.status, 200); const image = await imageResponse.json();
  const p = model.createFluxoFicha(); p.fields.reference = 'WORKER-01'; p.fields.relatedReference = 'WORKER-B'; p.fields.description = 'Conjunto completo';
  p.drawings.front = image.url; p.materials = [{ item: 'Botão', code: 'BT-1', color: 'Azul', quantity: '4', unit: 'un', placement: 'Costas' }];
  const response = await request('/api/fluxo-fichas', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'fluxo-worker', project: p, expectedUpdatedAt: null }) });
  assert.equal(response.status, 200); const saved = await response.json();
  const opened = await (await request('/api/fluxo-fichas?id=fluxo-worker')).json();
  assert.equal(opened.entry.project.fields.relatedReference, 'WORKER-B'); assert.equal(opened.entry.project.materials[0].item, 'Botão');
  const file = await request(image.url); assert.equal(file.status, 200); assert.match(file.headers.get('content-type'), /image\/png/); assert.deepEqual(Buffer.from(await file.arrayBuffer()), bytes);
  const list = await (await request('/api/fluxo-fichas')).json(); assert.equal(list.entries[0].reference, 'WORKER-01');
  const removed = await request(`/api/fluxo-fichas?id=fluxo-worker&updatedAt=${encodeURIComponent(saved.entry.updatedAt)}`, { method: 'DELETE', headers });
  assert.equal(removed.status, 200); assert.equal((await request('/api/fluxo-fichas?id=fluxo-worker')).status, 404);
});

test('the production worker links one Kanban card to each saved ficha and persists its movement and comments in D1', async () => {
  assert.equal((await request('/api/alpha-flux', { method: 'POST', headers: { origin: headers.origin }, body: '{}' })).status, 401);
  const project = model.createFluxoFicha(); project.fields.reference = 'KANBAN-WORKER'; project.fields.stylist = 'ANA';
  const response = await request('/api/fluxo-fichas', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'fluxo-kanban-worker', project, expectedUpdatedAt: null }) });
  assert.equal(response.status, 200); const saved = await response.json();
  let board = await (await request('/api/alpha-flux')).json();
  assert.equal(board.entries.length, 1); assert.equal(board.entries[0].ref, project.fields.reference); assert.equal(board.entries[0].id, saved.entry.id);
  const mutate = (action, stamp) => request('/api/alpha-flux', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ id: saved.entry.id, actorId: 'henrique_nascimento', expectedUpdatedAt: stamp, action }) });
  const moved = await mutate({ type: 'move', sectorId: 'mesa_desenho', rank: 123 }, null); assert.equal(moved.status, 200); const movement = await moved.json();
  const comment = await mutate({ type: 'comment', title: 'Aprovação', text: 'Pronto para desenhar' }, movement.updatedAt); assert.equal(comment.status, 200);
  assert.equal((await mutate({ type: 'favorite', value: true }, movement.updatedAt)).status, 409);
  board = await (await request('/api/alpha-flux')).json(); assert.equal(board.entries.length, 1); assert.equal(board.entries[0].currentSector, 'mesa_desenho');
  const history = await (await request(`/api/alpha-flux?id=${saved.entry.id}`)).json();
  assert.equal(history.state.comments[0].anotacao, 'Pronto para desenhar'); assert.equal(history.state.movements[0].fase, 'pre_ficha');
  const updated = structuredClone(project); updated.fields.description = 'Ficha atualizada';
  assert.equal((await request('/api/fluxo-fichas', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ id: saved.entry.id, project: updated, expectedUpdatedAt: saved.entry.updatedAt }) })).status, 200);
  board = await (await request('/api/alpha-flux')).json(); assert.equal(board.entries.length, 1); assert.equal(board.entries[0].descComercial, 'Ficha atualizada'); assert.equal(board.entries[0].currentSector, 'mesa_desenho');
  const report = await (await request('/api/alpha-flux?report=1')).json(); assert.equal(report.movements.length, 1);
});

test('the production worker serves the imported rich prompt library and stores full long texts in D1', async () => {
  const first = await (await request('/api/prompts/library')).json();
  assert.equal(first.entries.filter(item => item.id.startsWith('alphabeto-')).length, 4);
  const longest = first.entries.find(item => item.id === 'alphabeto-child-outfit');
  assert.ok(longest.prompt.length > 27000);
  const entries = structuredClone(first.entries); const edited = entries.find(item => item.id === longest.id);
  edited.notes = 'Observações literais\n${cor}\nEquipe Alphabeto'; edited.negative = 'Sem alterar a roupa'; edited.favorite = true;
  const body = JSON.stringify({ entries, expectedUpdatedAt: first.updatedAt, legacyRevision: first.legacyRevision });
  assert.equal((await request('/api/prompts/library', { method: 'POST', body })).status, 401);
  const saved = await request('/api/prompts/library', { method: 'POST', headers, body }); assert.equal(saved.status, 200);
  const fresh = await (await request('/api/prompts/library')).json();
  const reopened = fresh.entries.find(item => item.id === longest.id);
  assert.equal(reopened.prompt, longest.prompt); assert.equal(reopened.notes, edited.notes); assert.equal(reopened.negative, edited.negative); assert.equal(reopened.favorite, true);
  assert.equal((await request('/api/prompts/library', { method: 'POST', headers, body })).status, 409);
  const legacy = fresh.entries.find(item => item.id === 'prompt-worker'); assert.ok(legacy);
  for (const [method, path, data] of [
    ['POST', '/api/prompts', { id: 'prompt-invisible', title: 'Novo', category: 'Infantil', text: 'Não pode desaparecer', expectedUpdatedAt: null }],
    ['POST', '/api/prompts', { id: legacy.id, title: legacy.title, category: legacy.category, text: 'Alteração invisível', expectedUpdatedAt: new Date(legacy.updatedAt).toISOString() }],
    ['DELETE', `/api/prompts?id=${legacy.id}&updatedAt=${encodeURIComponent(new Date(legacy.updatedAt).toISOString())}`],
  ]) {
    const denied = await request(path, { method, headers, ...(data ? { body: JSON.stringify(data) } : {}) });
    assert.equal(denied.status, 409); assert.match((await denied.json()).message, /recarregue|reabra/i);
  }
  assert.deepEqual((await (await request('/api/prompts/library')).json()).entries, fresh.entries);
});
