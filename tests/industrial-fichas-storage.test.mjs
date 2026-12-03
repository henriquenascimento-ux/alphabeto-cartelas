import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { webcrypto } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';

async function moduleAt(file, imports = {}) {
  const exports = {}; const source = await readFile(new URL(file, import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText,
    { exports, require: name => { if (!(name in imports)) throw new Error(`Unknown import ${name}`); return imports[name]; }, structuredClone, atob, btoa, TextEncoder, TextDecoder, crypto: webcrypto, Request, Response, Headers, URL, Blob, File, FormData, fetch, console, Uint8Array });
  return exports;
}
const model = await moduleAt('../ui/src/utils/industrialFicha.ts');
const auth = await moduleAt('../app/server/edit-session.ts');
const database = new DatabaseSync(':memory:');
database.exec("CREATE TABLE shared_site_state (key TEXT PRIMARY KEY, payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)");
database.prepare('INSERT INTO shared_site_state VALUES (?, ?, ?)').run('catalog', '{"palettes":["unchanged"]}', '2026-01-01');
const db = { prepare(sql) {
  const statement = database.prepare(sql); let params = [];
  return { bind(...values) { params = values; return this; }, async first() { return statement.get(...params) || null; }, async all() { return { results: statement.all(...params) }; }, async run() { const result = statement.run(...params); return { success: true, meta: { changes: Number(result.changes) } }; } };
} };
const blobs = new Map();
const writes = new Map();
const bucket = {
  async head(key) { return blobs.has(key) ? { key } : null; },
  async put(key, bytes, metadata) {
    assert.ok(!writes.has(key) || Date.now() - writes.get(key) >= 1000, 'avoid rapid writes to the same R2 key');
    writes.set(key, Date.now()); blobs.set(key, { bytes, metadata });
  },
  async get(key) { const item = blobs.get(key); if (!item) return null; const blob = new Blob([item.bytes]); return { arrayBuffer: () => blob.arrayBuffer(), json: async () => JSON.parse(await blob.text()) }; },
  async delete(keys) { for (const key of Array.isArray(keys) ? keys : [keys]) blobs.delete(key); },
};
const secret = 'test-only-industrial-session';
const imports = {
  '@/app/server/edit-session': auth,
  '@/app/server/runtime-env': { getAlphaCartelasRuntimeEnv: () => ({ EDIT_SESSION_SECRET: secret }) },
  '@/app/server/shared-storage': { getSharedStorage: () => ({ db, bucket }), sharedJson: (body, status = 200) => Response.json(body, { status }) },
  '@/ui/src/utils/industrialFicha': model,
};
let route;
try { route = await moduleAt('../app/api/industrial-fichas/route.ts', imports); } catch (error) { if (error.code !== 'ENOENT') throw error; }
test('industrial fichas have a durable storage endpoint', () => assert.equal(typeof route?.POST, 'function', 'Industrial ficha saving is missing'));
if (route) {
  const token = await auth.createEditSessionToken(secret);
  const headers = { 'content-type': 'application/json', origin: 'https://alpha.test', cookie: `alpha_cartelas_edit_session=${token}` };
  const project = model.createIndustrialProject();
  project.groups.numeric.fields_by_page['2'].reference = '50.123';
  Object.assign(project.groups.numeric.fields_by_page['2'], { fabric: 'GALLES | SILKY', fabric_custom: 'COM ELASTANO', delivery: 'CAD | STRIKE OFF', delivery_custom: 'APROVAR CORES', technique: 'DIGITAL | SILK SCREEN', technique_custom: 'BASE BRANCA' });
  const request = (body, overrides = {}) => new Request('https://alpha.test/api/industrial-fichas', { method: 'POST', headers: { ...headers, ...overrides }, body: JSON.stringify(body) });
  test('visitors and cross-origin callers cannot modify the shared library', async () => {
    assert.equal((await route.POST(request({ id: 'industrial-test', project }, { cookie: '' }))).status, 401);
    assert.equal((await route.POST(request({ id: 'industrial-test', project }, { origin: 'https://other.test' }))).status, 403);
  });
  test('saved ficha survives reopening and does not alter the existing color catalog', async () => {
    const result = await route.POST(request({ id: 'industrial-test', project, expectedUpdatedAt: null }));
    assert.equal(result.status, 200); const saved = await result.json();
    assert.equal(saved.entry.project.groups.numeric.fields_by_page['8'].reference, '50.123');
    const reopened = await (await route.GET(new Request('https://alpha.test/api/industrial-fichas?id=industrial-test'))).json();
    assert.equal(reopened.entry.project.groups.numeric.fields_by_page['2'].reference, '50.123');
    for (const [field, expected] of Object.entries({ fabric: 'GALLES | SILKY', fabric_custom: 'COM ELASTANO', delivery: 'CAD | STRIKE OFF', delivery_custom: 'APROVAR CORES', technique: 'DIGITAL | SILK SCREEN', technique_custom: 'BASE BRANCA' })) assert.equal(reopened.entry.project.groups.numeric.fields_by_page['8'][field], expected);
    const listed = await (await route.GET(new Request('https://alpha.test/api/industrial-fichas'))).json();
    assert.ok(listed.entries.some(entry => entry.id === 'industrial-test'));
    assert.equal(database.prepare("SELECT payload_json FROM shared_site_state WHERE key='catalog'").get().payload_json, '{"palettes":["unchanged"]}');
  });
  test('an older open ficha cannot overwrite a newer save', async () => {
    const response = await route.POST(request({ id: 'industrial-test', project, expectedUpdatedAt: '2000-01-01' }));
    assert.equal(response.status, 409);
  });
  test('image uploads preserve exact PNG bytes and require the editor session', async () => {
    const assets = await moduleAt('../app/api/industrial-fichas/assets/route.ts', imports);
    const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAt8AAAAASUVORK5CYII=', 'base64');
    const make = (authenticated, imageBytes = bytes) => {
      const body = new FormData(); body.set('id', 'industrial-images'); body.set('image', new Blob([imageBytes], { type: 'image/png' }), 'ficha.png');
      return new Request('https://alpha.test/api/industrial-fichas/assets', { method: 'POST', headers: { origin: 'https://alpha.test', cookie: authenticated ? headers.cookie : '' }, body });
    };
    assert.equal((await assets.POST(make(false))).status, 401);
    assert.equal((await assets.POST(make(true, Buffer.from('<svg></svg>')))).status, 400);
    const response = await assets.POST(make(true)); assert.equal(response.status, 200);
    const result = await response.json(); const key = new URL(result.url, 'https://alpha.test').searchParams.get('key');
    assert.deepEqual(Buffer.from(blobs.get(key).bytes), bytes);
    assert.equal(blobs.get(key).metadata.httpMetadata.contentType, 'image/png');
    const projectWithImage = model.createIndustrialProject(); projectWithImage.groups.numeric.sizes['2'] = result.url;
    assert.equal((await route.POST(request({ id: 'industrial-images', project: projectWithImage, expectedUpdatedAt: null }))).status, 200);
  });
  test('missing assets and arbitrary IDs cannot enter the shared saved state', async () => {
    const invalid = model.createIndustrialProject(); invalid.groups.numeric.sizes['2'] = '/api/fichas/file?key=fichas%2Findustrial%2Findustrial-test%2F0123456789abcdef01234567.png';
    assert.equal((await route.POST(request({ id: 'industrial-missing', project: invalid, expectedUpdatedAt: null }))).status, 400);
    assert.equal((await route.POST(request({ id: 'catalog', project, expectedUpdatedAt: null }))).status, 400);
  });
  test('large images upload in bounded parts, retain exact bytes and reopen from the library', async () => {
    const assets = await moduleAt('../app/api/industrial-fichas/assets/route.ts', imports);
    const id = 'industrial-chunked'; const uploadId = '0123456789abcdef0123456789abcdef'; const chunkSize = 256 * 1024;
    const bytes = Buffer.alloc(3 * 1024 * 1024 + 31, 123);
    Buffer.from('89504e470d0a1a0a', 'hex').copy(bytes);
    const send = async (action, fields = {}, extraHeaders = {}) => {
      const data = new FormData(); data.set('action', action); data.set('id', id); data.set('uploadId', uploadId);
      for (const [key, value] of Object.entries(fields)) data.set(key, value instanceof Blob ? value : String(value));
      return assets.POST(new Request('https://alpha.test/api/industrial-fichas/assets', { method: 'POST', headers: { origin: 'https://alpha.test', cookie: headers.cookie, ...extraHeaders }, body: data }));
    };
    const manifest = { totalBytes: bytes.length, parts: Math.ceil(bytes.length / chunkSize) };
    assert.equal((await send('init', manifest, { cookie: '' })).status, 401);
    assert.equal((await send('init', manifest, { origin: 'https://other.test' })).status, 403);
    assert.equal((await send('init', manifest)).status, 200);
    assert.equal((await send('complete')).status, 409, 'missing chunks cannot produce a final image');
    assert.equal((await send('part', { index: 0, image: new Blob([bytes]) })).status, 413);
    assert.equal((await send('part', { index: '0oops', image: new Blob([bytes.subarray(0, chunkSize)]) })).status, 400);
    for (let index = 0; index < manifest.parts; index++) {
      assert.equal((await send('part', { index, image: new Blob([bytes.subarray(index * chunkSize, (index + 1) * chunkSize)]) })).status, 200);
    }
    const result = await send('complete'); assert.equal(result.status, 200); const saved = await result.json();
    assert.equal((await (await send('complete')).json()).url, saved.url, 'retrying completion returns the same image');
    const key = new URL(saved.url, 'https://alpha.test').searchParams.get('key');
    assert.deepEqual(Buffer.from(blobs.get(key).bytes), bytes);
    assert.ok(![...blobs.keys()].some(key => key.includes(uploadId) && /\/part-/.test(key)), 'completed parts are cleaned up');
    const withImage = model.createIndustrialProject(); withImage.groups.numeric.sizes['2'] = saved.url;
    withImage.groups.numeric.fields_by_page['2'].reference = 'CHUNK-123';
    assert.equal((await route.POST(request({ id, project: withImage, expectedUpdatedAt: null }))).status, 200);
    const listed = await (await route.GET(new Request('https://alpha.test/api/industrial-fichas'))).json();
    assert.equal(listed.entries.find(entry => entry.id === id).previewUrl, saved.url);
    const reopened = await (await route.GET(new Request(`https://alpha.test/api/industrial-fichas?id=${id}`))).json();
    assert.equal(reopened.entry.project.groups.numeric.sizes['2'], saved.url);
    await send('cancel'); assert.ok(blobs.has(key), 'cancelling staging never removes saved images');
  });
  test('deleting an industrial ficha leaves other site data intact', async () => {
    const response = await route.DELETE(new Request('https://alpha.test/api/industrial-fichas?id=industrial-test', { method: 'DELETE', headers }));
    assert.equal(response.status, 200);
    assert.equal((await route.GET(new Request('https://alpha.test/api/industrial-fichas?id=industrial-test'))).status, 404);
    assert.ok(database.prepare("SELECT * FROM shared_site_state WHERE key='catalog'").get());
  });
  test('editor saves large inline images through a size-limited gateway and reuses completed uploads on retry', async () => {
    const client = await moduleAt('../ui/src/utils/industrialFichaStorage.ts', { './industrialFicha': model });
    const assets = await moduleAt('../app/api/industrial-fichas/assets/route.ts', imports);
    const bytes = Buffer.alloc(2 * 1024 * 1024 + 12, 75); Buffer.from('89504e470d0a1a0a', 'hex').copy(bytes);
    const draft = model.createIndustrialProject(); const image = `data:image/png;base64,${bytes.toString('base64')}`;
    draft.groups.numeric.sizes['2'] = image; draft.groups.letter.rapport = image;
    draft.groups.numeric.fields_by_page['2'].reference = 'EDITOR-123';
    let inits = 0; let failMetadata = true; let lostPart = false; let lostCompletion = false; const cache = new Map(); const sentSizes = [];
    const gateway = async (url, options = {}) => {
      if (url.startsWith('data:')) return fetch(url);
      const real = new Request(new URL(url, 'https://alpha.test'), { ...options, headers: options.body instanceof FormData ? { origin: headers.origin, cookie: headers.cookie } : { ...headers, ...options.headers } });
      const size = (await real.clone().arrayBuffer()).byteLength; sentSizes.push(size);
      if (size > 512 * 1024) return new Response('Payload Too Large', { status: 413 });
      if (url.endsWith('/assets')) {
        const action = (await real.clone().formData()).get('action'); if (action === 'init') inits++;
        const response = await assets.POST(real);
        if (action === 'part' && !lostPart) { lostPart = true; return new Response('Unavailable', { status: 503 }); }
        if (action === 'complete' && !lostCompletion) { lostCompletion = true; return new Response('Unavailable', { status: 503 }); }
        return response;
      }
      if (options.method !== 'POST') return route.GET(real);
      assert.ok(!String(options.body).includes('data:image'), 'metadata contains stored URLs, never inline image bytes');
      if (failMetadata) return new Response('Service Unavailable', { status: 503 });
      return route.POST(real);
    };
    const input = { id: 'industrial-editor-test', project: draft, expectedUpdatedAt: null, cache };
    await assert.rejects(() => client.saveIndustrialProject(input, gateway), /salvar|indisponível/i);
    assert.equal(draft.groups.numeric.sizes['2'], image, 'a failed save keeps the editable draft intact');
    assert.equal(cache.size, 1); assert.equal(inits, 1, 'same image in multiple pages uploads once');
    failMetadata = false;
    const saved = await client.saveIndustrialProject(input, gateway);
    assert.equal(inits, 1, 'retry reuses the completed image');
    assert.ok(sentSizes.every(size => size < 300 * 1024));
    const reopened = await (await route.GET(new Request(`https://alpha.test/api/industrial-fichas?id=${input.id}`))).json();
    assert.equal(reopened.entry.updatedAt, saved.updatedAt);
    assert.equal(reopened.entry.project.groups.letter.rapport, saved.project.groups.numeric.sizes['2']);
    const key = new URL(saved.project.groups.numeric.sizes['2'], 'https://alpha.test').searchParams.get('key');
    assert.deepEqual(Buffer.from(blobs.get(key).bytes), bytes);
  });
  test('a lost save response is confirmed by reading back the exact saved ficha', async () => {
    const client = await moduleAt('../ui/src/utils/industrialFichaStorage.ts', { './industrialFicha': model });
    const draft = model.createIndustrialProject(); draft.groups.numeric.fields_by_page['2'].reference = 'ACK-123';
    const gateway = async (url, options = {}) => {
      const req = new Request(new URL(url, 'https://alpha.test'), { ...options, headers });
      if (options.method === 'POST') { assert.equal((await route.POST(req)).status, 200); throw new Error('Connection lost after save'); }
      return route.GET(req);
    };
    const saved = await client.saveIndustrialProject({ id: 'industrial-lost-response', project: draft, expectedUpdatedAt: null }, gateway);
    assert.equal(saved.project.groups.numeric.fields_by_page['2'].reference, 'ACK-123');
    assert.ok(saved.updatedAt);
  });
  test('plain-text hosting errors and expired sessions have usable messages', async () => {
    const client = await moduleAt('../ui/src/utils/industrialFichaStorage.ts', { './industrialFicha': model });
    await assert.rejects(() => client.readIndustrialResponse(new Response('Payload Too Large', { status: 413 })), error => error.status === 413 && !/JSON|Unexpected token/.test(error.message));
    await assert.rejects(() => client.readIndustrialResponse(new Response('<html>Unauthorized</html>', { status: 401 })), error => error.status === 401 && /edição/i.test(error.message));
  });
  test('a successful POST alone cannot confirm a ficha absent from durable storage', async () => {
    const client = await moduleAt('../ui/src/utils/industrialFichaStorage.ts', { './industrialFicha': model });
    const project = model.createIndustrialProject(); const id = 'industrial-unconfirmed';
    const gateway = async (url, options = {}) => options.method === 'POST'
      ? Response.json({ ok: true, entry: { id, project, updatedAt: new Date().toISOString() } })
      : route.GET(new Request(new URL(url, 'https://alpha.test')));
    await assert.rejects(() => client.saveIndustrialProject({ id, project, expectedUpdatedAt: null }, gateway), /confirmar|encontrada|salv/i);
    assert.equal((await route.GET(new Request(`https://alpha.test/api/industrial-fichas?id=${id}`))).status, 404);
  });
  test('confirmation also requires the saved revision to appear in Biblioteca', async () => {
    const client = await moduleAt('../ui/src/utils/industrialFichaStorage.ts', { './industrialFicha': model });
    const project = model.createIndustrialProject(); const id = 'industrial-list-verification';
    const gateway = async (url, options = {}) => {
      const req = new Request(new URL(url, 'https://alpha.test'), { ...options, headers });
      if (options.method === 'POST') return route.POST(req);
      if (url.includes('?id=')) return route.GET(req);
      return Response.json({ ok: true, entries: [] });
    };
    await assert.rejects(() => client.saveIndustrialProject({ id, project, expectedUpdatedAt: null }, gateway), /Biblioteca/);
    assert.equal((await route.GET(new Request(`https://alpha.test/api/industrial-fichas?id=${id}`))).status, 200);
  });
  test('imported PDF pages upload, save, appear in Biblioteca and reopen with every page preserved', async () => {
    const client = await moduleAt('../ui/src/utils/industrialFichaStorage.ts', { './industrialFicha': model });
    const assets = await moduleAt('../app/api/industrial-fichas/assets/route.ts', imports);
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAt8AAAAASUVORK5CYII=';
    const draft = model.createIndustrialProject(); draft.groups.numeric.fields_by_page['2'].reference = 'PDF-70000';
    draft.imported_pdf = { name: 'ficha.pdf', pages: [{ image: png, width: 595, height: 842 }, { image: png, width: 842, height: 595 }] };
    const gateway = async (url, options = {}) => {
      if (url.startsWith('data:')) return fetch(url);
      const req = new Request(new URL(url, 'https://alpha.test'), { ...options, headers: { ...headers, ...(options.body instanceof FormData ? { 'content-type': undefined } : {}) } });
      if (options.body instanceof FormData) { req.headers.delete('content-type'); return assets.POST(new Request(new URL(url, 'https://alpha.test'), { method: 'POST', headers: { origin: headers.origin, cookie: headers.cookie }, body: options.body })); }
      return options.method === 'POST' ? route.POST(req) : route.GET(req);
    };
    const saved = await client.saveIndustrialProject({ id: 'industrial-pdf-save', project: draft, expectedUpdatedAt: null }, gateway);
    assert.equal(saved.project.imported_pdf?.pages.length, 2);
    assert.equal(saved.project.imported_pdf.pages[1].width, 842);
    assert.ok(model.isStoredIndustrialImage(saved.project.imported_pdf.pages[0].image));
    const listed = await (await route.GET(new Request('https://alpha.test/api/industrial-fichas'))).json();
    assert.equal(listed.entries.find(entry => entry.id === saved.id).previewUrl, saved.project.imported_pdf.pages[0].image);
    const missing = structuredClone(saved.project); missing.imported_pdf.pages[0].image = '/api/fichas/file?key=fichas%2Findustrial%2Findustrial-missing%2Faaaaaaaaaaaaaaaaaaaaaaaa.png';
    assert.equal((await route.POST(request({ id: 'industrial-pdf-missing', project: missing }))).status, 400);
    const unsafe = structuredClone(draft);
    assert.equal((await route.POST(request({ id: 'industrial-pdf-raw', project: unsafe }))).status, 400);
    assert.equal((await route.POST(request({ id: 'industrial-pdf-anon', project: draft }, { cookie: '' }))).status, 401);
  });

}
