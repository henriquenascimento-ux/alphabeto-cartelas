import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createHmac, randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { Miniflare } from 'miniflare';
import { zipSync, strToU8 } from 'fflate';

const storage = new Miniflare({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } };',
  d1Databases: ['DB'],
  r2Buckets: ['BUCKET'],
});
after(() => storage.dispose());
const db = await storage.getD1Database('DB');
const bucket = await storage.getR2Bucket('BUCKET');
for (const filename of (await readdir(new URL('../drizzle/', import.meta.url))).filter(name => name.endsWith('.sql')).sort()) {
  const migration = await readFile(new URL(`../drizzle/${filename}`, import.meta.url), 'utf8');
  for (const statement of migration.split('--> statement-breakpoint').map(sql => sql.trim()).filter(Boolean)) {
    await db.prepare(statement).run();
  }
}
const { default: worker } = await import('../dist/server/index.js');
const secret = randomUUID();
const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600, nonce: randomUUID() })).toString('base64url');
const cookie = `alpha_cartelas_edit_session=${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
const env = { DB: db, BUCKET: bucket, EDIT_SESSION_SECRET: secret, ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };
const request = (path, options = {}) => worker.fetch(new Request(`https://alphabeto.test${path}`, options), env, context);
const auth = { cookie, origin: 'https://alphabeto.test' };

test('the downloads catalog starts empty and does not seed the removed packages', async () => {
  const response = await request('/api/downloads');
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).files, []);
});

test('publishing and removing downloads require the existing edit session', async () => {
  assert.equal((await request('/api/downloads', { method: 'POST' })).status, 401);
  assert.equal((await request(`/api/downloads?id=${randomUUID()}`, { method: 'DELETE' })).status, 401);
  assert.equal((await request('/api/downloads', { method: 'POST', headers: { cookie, origin: 'https://another.test' } })).status, 403);
});

test('a manual upload persists its metadata and exact bytes until the editor removes it', async () => {
  const bytes = new Uint8Array([80, 75, 3, 4, 17, 80, 255, 0]);
  const form = new FormData();
  form.set('file', new File([bytes], 'Coleção verão.zip', { type: 'application/zip' }));
  form.set('title', 'Arquivo escolhido');
  form.set('description', 'Material para a equipe');
  form.set('version', '2.1');
  const uploaded = await request('/api/downloads', { method: 'POST', headers: auth, body: form });
  assert.equal(uploaded.status, 201);
  const { file } = await uploaded.json();
  assert.equal(file.title, 'Arquivo escolhido');
  assert.equal(file.description, 'Material para a equipe');
  assert.equal(file.version, '2.1');
  assert.equal(file.filename, 'Coleção verão.zip');
  assert.equal(file.size, bytes.length);
  const listed = await request('/api/downloads');
  assert.equal((await listed.json()).files[0].id, file.id);
  const downloaded = await request(file.url);
  assert.equal(downloaded.status, 200);
  assert.match(downloaded.headers.get('content-disposition'), /^attachment;/);
  assert.equal(downloaded.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(new Uint8Array(await downloaded.arrayBuffer()), bytes);
  const removed = await request(`/api/downloads?id=${file.id}`, { method: 'DELETE', headers: auth });
  assert.equal(removed.status, 200);
  assert.deepEqual((await (await request('/api/downloads')).json()).files, []);
  assert.equal((await request(file.url)).status, 404);
  assert.equal((await bucket.list({ prefix: 'downloads/' })).objects.length, 0);
});

test('empty uploads and requests larger than the stated limit are rejected', async () => {
  const form = new FormData();
  form.set('file', new File([], 'vazio.zip'));
  assert.equal((await request('/api/downloads', { method: 'POST', headers: auth, body: form })).status, 400);
  assert.equal((await request('/api/downloads', { method: 'POST', headers: { ...auth, 'content-length': String(34 * 1024 * 1024) } })).status, 413);
});

test('an extension can publish its real index and assets as an isolated interactive cover', async () => {
  const archive = zipSync({
    'Extensão/index.html': strToU8('<!doctype html><html><head><link rel="stylesheet" href="css/style.css"></head><body><button>Testar</button><script src="js/main.js"></script></body></html>'),
    'Extensão/css/style.css': strToU8('body { background: #888; }'),
    'Extensão/js/main.js': strToU8('document.querySelector("button").textContent = "Interface real";'),
    'Extensão/assets/logo.png': new Uint8Array([137, 80, 78, 71]),
    'Extensão/install.exe': new Uint8Array([77, 90]),
  });
  const form = new FormData();
  form.set('file', new File([new Uint8Array([77, 90, 17])], 'Extensão-Setup.exe'));
  form.set('preview', new File([archive], 'interface.zip'));
  const response = await request('/api/downloads', { method: 'POST', headers: auth, body: form });
  assert.equal(response.status, 201);
  const { file } = await response.json();
  assert.match(file.previewUrl, /\/api\/downloads\/preview\//);
  const cover = await request(file.previewUrl);
  assert.equal(cover.status, 200);
  assert.match(cover.headers.get('content-type'), /^text\/html/);
  assert.match(cover.headers.get('content-security-policy'), /sandbox allow-scripts/);
  assert.doesNotMatch(cover.headers.get('content-security-policy'), /allow-same-origin/);
  assert.ok(cover.headers.get('content-security-policy').includes(`connect-src https://alphabeto.test/api/downloads/preview/${file.id}/;`));
  assert.match(await cover.text(), /<button>Testar<\/button>/);
  const jsUrl = new URL('js/main.js', `https://alphabeto.test${file.previewUrl}`);
  const script = await request(`${jsUrl.pathname}${jsUrl.search}`);
  assert.equal(script.status, 200);
  assert.equal(await script.text(), 'document.querySelector("button").textContent = "Interface real";');
  assert.equal(script.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await request(new URL('install.exe', jsUrl).pathname)).status, 404);
  assert.deepEqual(new Uint8Array(await (await request(file.url)).arrayBuffer()), new Uint8Array([77, 90, 17]));
  assert.equal((await (await request('/api/downloads')).json()).files[0].previewUrl, file.previewUrl);
  await request(`/api/downloads?id=${file.id}`, { method: 'DELETE', headers: auth });
  assert.equal((await request(file.previewUrl)).status, 404);
  assert.equal((await bucket.list({ prefix: `download-previews/${file.id}/` })).objects.length, 0);
});

test('the editor can replace an existing cover without uploading the installer again', async () => {
  const form = new FormData();
  form.set('file', new File(['installer'], 'Meu painel.exe'));
  const { file } = await (await request('/api/downloads', { method: 'POST', headers: auth, body: form })).json();
  const path = `/api/downloads?id=${file.id}`;
  assert.equal((await request(path, { method: 'PATCH' })).status, 401);
  assert.equal((await request(path, { method: 'PATCH', headers: { cookie, origin: 'https://another.test' } })).status, 403);
  const first = new FormData();
  first.set('preview', new File(['<h1>Primeira capa</h1>'], 'index.html'));
  const edited = await request(path, { method: 'PATCH', headers: auth, body: first });
  assert.equal(edited.status, 200);
  const initial = (await edited.json()).file;
  const oldKeys = (await bucket.list({ prefix: `download-previews/${file.id}/` })).objects.map(object => object.key);
  const second = new FormData();
  second.set('preview', new File(['<h1>Nova capa</h1>'], 'index.html'));
  const next = (await (await request(path, { method: 'PATCH', headers: auth, body: second })).json()).file;
  assert.notEqual(initial.previewUrl, next.previewUrl);
  assert.match(await (await request(next.previewUrl)).text(), /<h1>Nova capa<\/h1>/);
  assert.equal(await (await request(next.url)).text(), 'installer');
  for (const key of oldKeys) assert.equal(await bucket.get(key), null);
  await request(path, { method: 'DELETE', headers: auth });
});

test('invalid, oversized and escaping preview archives do not leave installer or cover objects behind', async () => {
  const previews = [
    new File(['broken zip'], 'interface.zip'),
    new File([zipSync({ 'main.js': strToU8('void 0') })], 'missing-index.zip'),
    new File([zipSync({ '../index.html': strToU8('<h1>Escaping</h1>') })], 'escaping.zip'),
    new File([zipSync({ 'index.html': new Uint8Array(13 * 1024 * 1024) })], 'too-expanded.zip'),
    new File([], 'index.html'),
  ];
  for (const preview of previews) {
    const form = new FormData();
    form.set('file', new File(['installer'], 'example.exe'));
    form.set('preview', preview);
    const response = await request('/api/downloads', { method: 'POST', headers: auth, body: form });
    assert.ok([400, 413].includes(response.status), `${preview.name}: ${response.status}`);
  }
  assert.equal((await bucket.list({ prefix: 'download-previews/' })).objects.length, 0);
  assert.equal((await bucket.list({ prefix: 'downloads/' })).objects.length, 0);
});
