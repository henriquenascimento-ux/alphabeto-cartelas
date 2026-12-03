import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const auth = moduleLoader()('../app/server/edit-session.ts');
const secret = 'test-only-reference-storage-secret';
const token = await auth.createEditSessionToken(secret);
const referenceA = `reference-${'a'.repeat(32)}`;
const referenceB = `reference-${'b'.repeat(32)}`;
const imageBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAt8AAAAASUVORK5CYII=', 'base64');
const image = `data:image/png;base64,${imageBytes.toString('base64')}`;

function entry(id, overrides = {}, createdAt = '2026-01-01T10:00:00.000Z') {
  return {
    id, createdAt, updatedAt: createdAt,
    state: { code: 'A-100', type: 'silk', designer: 'ANA', placement: 'FRENTE', colors: [], displayOrder: 0, ...overrides },
  };
}

function harness(t) {
  const database = new DatabaseSync(':memory:');
  database.exec(`CREATE TABLE ficha_library (
    id TEXT PRIMARY KEY, state_json TEXT NOT NULL, reference_label TEXT NOT NULL DEFAULT '',
    search_text TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    deleted_at TEXT
  )`);
  t.after(() => database.close());
  const db = {
    prepare(sql) {
      const statement = database.prepare(sql);
      let params = [];
      return {
        bind(...values) { params = values; return this; },
        async first() { return statement.get(...params) || null; },
        async all() { return { success: true, results: statement.all(...params) }; },
        async run() {
          const result = statement.run(...params);
          return { success: true, meta: { changes: Number(result.changes) } };
        },
      };
    },
    async batch(statements) {
      database.exec('BEGIN');
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const blobs = new Map();
  const bucket = {
    async head(key) { return blobs.has(key) ? { key } : null; },
    async put(key, bytes, metadata) { blobs.set(key, { bytes, metadata }); },
  };
  const runtime = { getAlphaCartelasRuntimeEnv: () => ({ EDIT_SESSION_SECRET: secret, DB: db, BUCKET: bucket }) };
  const storage = moduleLoader({ '@/app/server/runtime-env': runtime })('../app/server/shared-storage.ts');
  const errors = [];
  const route = moduleLoader({
    '@/app/server/edit-session': auth,
    '@/app/server/runtime-env': runtime,
    '@/app/server/shared-storage': storage,
  }, { console: { ...console, error: (...args) => errors.push(args) } })('../app/api/fichas/route.ts');
  const request = (body, overrides = {}, method = 'POST', query = '') => new Request(`https://alpha.test/api/fichas${query}`, {
    method,
    headers: { 'content-type': 'application/json', origin: 'https://alpha.test', cookie: `alpha_cartelas_edit_session=${token}`, ...overrides },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const seed = (record, { createdAt = record.createdAt, updatedAt = record.updatedAt, deletedAt = null } = {}) => {
    database.prepare('INSERT INTO ficha_library VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      record.id, JSON.stringify(record.state), record.state.code || '', '', createdAt, updatedAt, deletedAt,
    );
  };
  const rows = () => database.prepare('SELECT * FROM ficha_library ORDER BY id').all();
  return { route, request, seed, rows, database, blobs, errors };
}

test('single and batch mutations still require same origin and a signed edit session', async t => {
  const { route, request, rows } = harness(t);
  const sheet = entry('ficha-auth01', { referenceId: referenceA });
  for (const payload of [{ entry: sheet }, { entries: [sheet] }]) {
    assert.equal((await route.POST(request(payload, { cookie: '' }))).status, 401);
    assert.equal((await route.POST(request(payload, { cookie: 'alpha_cartelas_edit_session=forged' }))).status, 401);
    assert.equal((await route.POST(request(payload, { origin: 'https://other.test' }))).status, 403);
    assert.equal((await route.POST(request(payload, { 'sec-fetch-site': 'cross-site' }))).status, 403);
  }
  assert.equal((await route.DELETE(request(undefined, { cookie: '' }, 'DELETE', '?id=ficha-auth01'))).status, 401);
  assert.equal((await route.PATCH(request({ order: [sheet.id] }, { origin: 'https://other.test' }, 'PATCH'))).status, 403);
  assert.equal(rows().length, 0);
});

test('a batch saves every sheet and returns sanitized envelopes with the same reference identity', async t => {
  const { route, request, rows, blobs } = harness(t);
  const sheets = [
    entry('ficha-alpha01', {
      referenceId: referenceA, code: '  A-100  ', designer: ' Ana\nSilva ', observations: 'Detalhes\u0000 técnicos',
      imageData: image, closeupImageData: image, pantonesEnabled: false, unwanted: 'discard',
      colors: [{ name: 'Azul', reference: '01', hex: '12abef', complement: ' Acabamento\nfosco ', tela: 200 }],
    }),
    entry('ficha-alpha02', { referenceId: referenceA, type: 'sublimation', displayOrder: 1, sublimationGallery: [image], closeupImageData: image }),
  ];
  const response = await route.POST(request({ entries: sheets }));
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.entry, undefined);
  assert.deepEqual(saved.entries.map(record => record.id), sheets.map(record => record.id));
  assert.deepEqual(saved.entries.map(record => record.state.referenceId), [referenceA, referenceA]);
  assert.equal(saved.entries[0].state.designer, 'Ana Silva');
  assert.equal(saved.entries[0].state.observations, 'Detalhes técnicos');
  assert.equal(saved.entries[0].state.code, 'A-100');
  assert.equal(saved.entries[0].state.unwanted, undefined);
  assert.equal(saved.entries[0].state.pantonesEnabled, true);
  assert.equal(saved.entries[0].state.colors[0].hex, '#12ABEF');
  assert.equal(saved.entries[0].state.colors[0].tela, 99);
  assert.equal(saved.entries[0].state.colors[0].complement, 'Acabamento fosco');
  assert.equal(saved.entries[0].state.libraryId, sheets[0].id);
  assert.equal(saved.entries[0].state.createdAt, saved.entries[0].createdAt);
  assert.equal(saved.entries[0].state.updatedAt, saved.entries[0].updatedAt);
  assert.match(saved.entries[0].state.closeupImageData, /^\/api\/fichas\/file\?key=/);
  assert.equal(saved.entries[1].state.closeupImageData, '');
  assert.equal(rows().length, 2);
  for (const record of saved.entries) {
    const key = new URL(record.state.imageData, 'https://alpha.test').searchParams.get('key');
    assert.deepEqual(Buffer.from(blobs.get(key).bytes), imageBytes);
    assert.equal(blobs.get(key).metadata.httpMetadata.contentType, 'image/png');
  }
  const reopened = await (await route.GET()).json();
  assert.deepEqual(reopened.entries.map(record => record.id), sheets.map(record => record.id));
  assert.deepEqual(reopened.entries.map(record => record.state.referenceId), [referenceA, referenceA]);
});

test('legacy single imports join an existing reference and preserve their response shape', async t => {
  const { route, request, seed, rows } = harness(t);
  seed(entry('ficha-legacy01', { referenceId: referenceA }));
  const response = await route.POST(request({ entry: entry('ficha-legacy02', { code: ' a-100 ', displayOrder: 1 }) }));
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.entries, undefined);
  assert.equal(saved.entry.id, 'ficha-legacy02');
  assert.equal(saved.entry.state.referenceId, referenceA);
  const updated = await route.POST(request({ entry: entry('ficha-legacy02', { designer: 'CAROL' }, '2099-01-01') }));
  const result = await updated.json();
  assert.equal(result.entry.state.referenceId, referenceA);
  assert.equal(result.entry.createdAt, '2026-01-01T10:00:00.000Z');
  assert.equal(result.entry.state.createdAt, result.entry.createdAt);
  assert.equal(rows().length, 2);
});

test('legacy groups retain compatible identities when a whole group is saved', async t => {
  const { route, request, seed, rows } = harness(t);
  seed(entry('ficha-legacy01'));
  seed(entry('ficha-legacy02', { displayOrder: 1 }));
  const response = await route.POST(request({ entries: [
    entry('ficha-legacy01', { referenceId: 'legacy-reference:A-100' }),
    entry('ficha-legacy03', { referenceId: 'legacy-reference:A-100', displayOrder: 2 }),
  ] }));
  assert.equal(response.status, 200);
  assert.equal(rows().length, 3);
  const imported = await (await route.POST(request({ entry: entry('ficha-legacy04') }))).json();
  assert.equal(imported.entry.state.referenceId, 'legacy-reference:A-100');
});

test('invalid groups are rejected before any sheet or image is written', async t => {
  const { route, request, rows, blobs } = harness(t);
  const first = entry('ficha-invalid01', { referenceId: referenceA, imageData: image });
  const invalidGroups = [
    [],
    [first, entry('ficha-invalid02', { referenceId: referenceB, imageData: image })],
    [first, entry('ficha-invalid02', { referenceId: referenceA, code: 'B-200' })],
    [first, { ...first }],
    [first, entry('bad', { referenceId: referenceA })],
    [entry('ficha-invalid01', { referenceId: referenceA, code: ' ' })],
    [first, { id: 'ficha-invalid02', state: [] }],
  ];
  for (const entries of invalidGroups) {
    assert.equal((await route.POST(request({ entries }))).status, 400);
    assert.equal(rows().length, 0);
    assert.equal(blobs.size, 0);
  }
  assert.equal((await route.POST(request(null))).status, 400);
});

test('a new reference cannot claim a code belonging to another identity', async t => {
  const { route, request, seed, rows, blobs } = harness(t);
  seed(entry('ficha-existing01', { referenceId: referenceA }));
  const before = rows();
  const response = await route.POST(request({ entries: [entry('ficha-conflict01', {
    referenceId: referenceB, code: ' a-100 ', imageData: image,
  })] }));
  assert.equal(response.status, 409);
  assert.deepEqual(rows(), before);
  assert.equal(blobs.size, 0);
});

test('a batch cannot restore a remotely deleted sibling, while legacy single restoration stays compatible', async t => {
  const { route, request, seed, rows, blobs } = harness(t);
  const first = entry('ficha-live01', { referenceId: referenceA, updatedAt: '2026-01-01T10:00:00.000Z' });
  const removed = entry('ficha-removed02', { referenceId: referenceA, displayOrder: 1, updatedAt: '2026-01-01T10:00:00.000Z' });
  seed(first);
  seed(removed, { updatedAt: '2026-10-20T10:00:00.000Z', deletedAt: '2026-10-20T10:00:00.000Z' });
  const before = rows();
  const response = await route.POST(request({ entries: [
    { ...first, updatedAt: '2099-01-01', state: { ...first.state, designer: 'Local edit', imageData: image } },
    removed,
  ] }));
  assert.equal(response.status, 409);
  const rejected = await response.json();
  assert.equal(rejected.code, 'ficha_deleted');
  assert.match(rejected.message, /excluída.*outra sessão/);
  assert.deepEqual(rows(), before);
  assert.equal(blobs.size, 0);

  assert.equal((await route.POST(request({ entry: removed }))).status, 200);
  assert.equal(rows().find(row => row.id === removed.id).deleted_at, null);
});

test('a stale sheet version rejects the whole batch before side effects, using state metadata rather than the new envelope time', async t => {
  const { route, request, seed, rows, blobs } = harness(t);
  const version = '2026-01-01T10:00:00.000Z';
  const remoteVersion = '2026-10-20T10:00:00.000Z';
  const first = entry('ficha-version01', { referenceId: referenceA, updatedAt: version });
  const second = entry('ficha-version02', { referenceId: referenceA, displayOrder: 1, updatedAt: version });
  seed(first);
  seed({ ...second, state: { ...second.state, designer: 'Remote edit', updatedAt: remoteVersion } }, { updatedAt: remoteVersion });
  const before = rows();
  const pending = [
    { ...first, updatedAt: '2099-01-01', state: { ...first.state, designer: 'Local edit', imageData: image } },
    { ...second, updatedAt: '2099-01-01' },
  ];
  const response = await route.POST(request({ entries: pending }));
  assert.equal(response.status, 409);
  const rejected = await response.json();
  assert.equal(rejected.code, 'ficha_updated');
  assert.match(rejected.message, /alterada.*outra sessão/);
  assert.deepEqual(rows(), before);
  assert.equal(blobs.size, 0);

  pending[1].state = { ...pending[1].state, designer: 'Remote edit', updatedAt: remoteVersion };
  assert.equal((await route.POST(request({ entries: pending }))).status, 200);
  assert.equal((await route.POST(request({ entry: second }))).status, 200);
});

test('database failure rolls back every sheet in a batch, including updates', async t => {
  const { route, request, seed, rows, database } = harness(t);
  seed(entry('ficha-atomic01', { referenceId: referenceA }));
  database.exec("CREATE TRIGGER reject_ficha BEFORE INSERT ON ficha_library WHEN NEW.id = 'ficha-reject02' BEGIN SELECT RAISE(ABORT, 'test failure'); END");
  const before = rows();
  const response = await route.POST(request({ entries: [
    entry('ficha-atomic01', { referenceId: referenceA, designer: 'CHANGED' }),
    entry('ficha-reject02', { referenceId: referenceA, displayOrder: 1 }),
  ] }));
  assert.equal(response.status, 503);
  assert.deepEqual(rows(), before);
});

test('reopening uses display order, original creation time and ID instead of the latest save time', async t => {
  const { route, seed } = harness(t);
  seed(entry('ficha-order02', { createdAt: '2099-01-01', displayOrder: 0 }, '2026-01-02'), { updatedAt: '2030-01-01' });
  seed(entry('ficha-order01', { displayOrder: 0 }, '2026-01-01'), { updatedAt: '2026-01-01' });
  seed(entry('ficha-order03', { displayOrder: 0 }, '2026-01-02'), { updatedAt: '2040-01-01' });
  seed(entry('ficha-order04', { displayOrder: 1 }, '2025-01-01'), { updatedAt: '2050-01-01' });
  const result = await (await route.GET()).json();
  assert.deepEqual(result.entries.map(record => record.id), ['ficha-order01', 'ficha-order02', 'ficha-order03', 'ficha-order04']);
  assert.equal(result.entries[1].createdAt, '2026-01-02');
  assert.equal(result.entries[1].state.createdAt, '2026-01-02');
});

test('saving a later sheet cannot replace the original first sheet after reopening', async t => {
  const { route, request, seed } = harness(t);
  seed(entry('ficha-first01', { referenceId: referenceA }, '2026-01-01'));
  seed(entry('ficha-first02', { referenceId: referenceA }, '2026-01-02'));
  const saved = await route.POST(request({ entries: [
    entry('ficha-first01', { referenceId: referenceA }, '2099-01-01'),
    entry('ficha-first02', { referenceId: referenceA, designer: 'Updated' }, '2099-01-01'),
  ] }));
  assert.equal(saved.status, 200);
  const result = await (await route.GET()).json();
  assert.deepEqual(result.entries.map(record => record.id), ['ficha-first01', 'ficha-first02']);
  assert.deepEqual(result.entries.map(record => record.createdAt), ['2026-01-01', '2026-01-02']);
});

test('PATCH reordering and soft deletion preserve reference identities and unrelated groups', async t => {
  const { route, request, seed, rows } = harness(t);
  seed(entry('ficha-maintain01', { referenceId: referenceA }));
  seed(entry('ficha-maintain02', { referenceId: referenceA, displayOrder: 1 }));
  seed(entry('ficha-other01', { referenceId: referenceB, code: 'B-200' }));
  const unrelated = rows().find(record => record.id === 'ficha-other01');
  const reorder = await route.PATCH(request({ order: ['ficha-maintain02', 'ficha-maintain01'] }, {}, 'PATCH'));
  assert.equal(reorder.status, 200);
  const reordered = await (await route.GET()).json();
  assert.equal(reordered.entries.filter(record => record.state.referenceId === referenceA)[0].id, 'ficha-maintain02');
  assert.equal((await route.DELETE(request(undefined, {}, 'DELETE', '?id=ficha-maintain01'))).status, 200);
  const deleted = await (await route.GET()).json();
  assert.deepEqual(deleted.deletedIds, ['ficha-maintain01']);
  assert.ok(!deleted.entries.some(record => record.id === 'ficha-maintain01'));
  assert.ok(rows().find(record => record.id === 'ficha-maintain01').deleted_at);
  assert.deepEqual(rows().find(record => record.id === 'ficha-other01'), unrelated);
});
