import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const model = moduleLoader()('../ui/src/utils/fluxoFicha.ts');
const auth = moduleLoader()('../app/server/edit-session.ts');
const database = new DatabaseSync(':memory:');
database.exec('CREATE TABLE shared_site_state (key TEXT PRIMARY KEY, payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)');
database.prepare('INSERT INTO shared_site_state VALUES (?, ?, ?)').run('industrial-ficha:industrial-original', '{"unchanged":true}', '2026-01-01');
const db = { prepare(sql) {
  const statement = database.prepare(sql); let params = [];
  return { bind(...values) { params = values; return this; }, async first() { return statement.get(...params) || null; }, async all() { return { results: statement.all(...params) }; }, async run() { const r = statement.run(...params); return { meta: { changes: Number(r.changes) } }; } };
} };
const blobs = new Map();
const bucket = { async head(key) { return blobs.has(key) ? { key } : null; }, async put(key, bytes, metadata) { blobs.set(key, { bytes, metadata }); } };
const secret = 'test-only-fluxo-edit-secret';
const load = moduleLoader({
  '@/app/server/edit-session': auth,
  '@/app/server/runtime-env': { getAlphaCartelasRuntimeEnv: () => ({ EDIT_SESSION_SECRET: secret }) },
  '@/app/server/shared-storage': { getSharedStorage: () => ({ db, bucket }), sharedJson: (body, status = 200) => Response.json(body, { status }) },
  '@/ui/src/utils/fluxoFicha': model,
});
const route = load('../app/api/fluxo-fichas/route.ts');
const assets = load('../app/api/fluxo-fichas/assets/route.ts');
const token = await auth.createEditSessionToken(secret);
const headers = { 'content-type': 'application/json', origin: 'https://alpha.test', cookie: `alpha_cartelas_edit_session=${token}` };
const request = (body, override = {}) => new Request('https://alpha.test/api/fluxo-fichas', { method: 'POST', headers: { ...headers, ...override }, body: JSON.stringify(body) });
const draft = reference => { const p = model.createFluxoFicha(); p.fields.reference = reference; p.fields.relatedReference = '5C-66008B'; p.fields.description = 'Conjunto listrado'; return p; };

test('shared changes require an existing editor session, same origin and a reference', async () => {
  assert.equal((await route.POST(request({ id: 'fluxo-test', project: draft('REF-01') }, { cookie: '' }))).status, 401);
  assert.equal((await route.POST(request({ id: 'fluxo-test', project: draft('REF-01') }, { origin: 'https://other.test' }))).status, 403);
  assert.equal((await route.POST(request({ id: 'fluxo-empty', project: draft(' ') }))).status, 400);
  assert.equal((await route.POST(request({ id: 'catalog', project: draft('REF-01') }))).status, 400);
});

test('references reopen with every field; duplicate references and stale edits are rejected atomically', async () => {
  const first = await route.POST(request({ id: 'fluxo-test', project: draft('REF-01'), expectedUpdatedAt: null }));
  assert.equal(first.status, 200); const saved = await first.json();
  const reopened = await (await route.GET(new Request('https://alpha.test/api/fluxo-fichas?id=fluxo-test'))).json();
  assert.equal(reopened.entry.project.fields.relatedReference, '5C-66008B');
  assert.equal((await route.POST(request({ id: 'fluxo-duplicate', project: draft('  ref-01  '), expectedUpdatedAt: null }))).status, 409);
  assert.equal((await route.POST(request({ id: 'fluxo-test', project: draft('REF-01'), expectedUpdatedAt: '2000-01-01' }))).status, 409);
  const next = draft('REF-01'); next.fields.description = 'Nova descrição';
  const update = await route.POST(request({ id: 'fluxo-test', project: next, expectedUpdatedAt: saved.entry.updatedAt }));
  assert.equal(update.status, 200);
  const deleteOld = await route.DELETE(new Request(`https://alpha.test/api/fluxo-fichas?id=fluxo-test&updatedAt=${encodeURIComponent(saved.entry.updatedAt)}`, { method: 'DELETE', headers }));
  assert.equal(deleteOld.status, 409);
  const latest = await update.json();
  const remove = await route.DELETE(new Request(`https://alpha.test/api/fluxo-fichas?id=fluxo-test&updatedAt=${encodeURIComponent(latest.entry.updatedAt)}`, { method: 'DELETE', headers }));
  assert.equal(remove.status, 200);
  assert.equal(database.prepare("SELECT payload_json FROM shared_site_state WHERE key='industrial-ficha:industrial-original'").get().payload_json, '{"unchanged":true}');
});

test('uploads preserve image bytes; missing or foreign images cannot enter saved records', async () => {
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAt8AAAAASUVORK5CYII=', 'base64');
  const make = (cookie, data = bytes) => {
    const body = new FormData(); body.set('id', 'fluxo-images'); body.set('image', new Blob([data], { type: 'image/png' }), 'ficha.png');
    return new Request('https://alpha.test/api/fluxo-fichas/assets', { method: 'POST', headers: { origin: headers.origin, cookie }, body });
  };
  assert.equal((await assets.POST(make(''))).status, 401);
  assert.equal((await assets.POST(make(headers.cookie, Buffer.from('<svg></svg>')))).status, 400);
  const response = await assets.POST(make(headers.cookie)); assert.equal(response.status, 200);
  const data = await response.json(); const key = model.fluxoStoredImageKey(data.url);
  assert.deepEqual(Buffer.from(blobs.get(key).bytes), bytes);
  const p = draft('IMAGEM-01'); p.drawings.front = data.url;
  assert.equal((await route.POST(request({ id: 'fluxo-images', project: p }))).status, 200);
  p.drawings.front = '/api/fichas/file?key=fichas%2Ffluxo%2Ffluxo-missing%2F0123456789abcdef01234567.png';
  assert.equal((await route.POST(request({ id: 'fluxo-missing', project: p }))).status, 400);
  p.drawings.front = '/api/fichas/file?key=fichas%2Findustrial%2Findustrial-test%2F0123456789abcdef01234567.png';
  assert.equal((await route.POST(request({ id: 'fluxo-foreign', project: p }))).status, 400);
});
