import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { moduleLoader } from './fluxo-test-helpers.mjs';

test('admin database export restores full rows, schema, indexes and long ficha payloads', async () => {
  const source = new DatabaseSync(':memory:');
  source.exec('CREATE TABLE ficha_library (id TEXT PRIMARY KEY, state_json TEXT NOT NULL, deleted_at TEXT); CREATE INDEX ficha_deleted ON ficha_library(deleted_at);');
  const insert = source.prepare('INSERT INTO ficha_library VALUES (?, ?, ?)');
  for (let index = 0; index < 105; index++) {
    insert.run(`ficha-${index}`, JSON.stringify({ name: `cor d'água ${index}`, long: 'x'.repeat(3000) }), index === 104 ? '2026-01-01' : null);
  }
  source.exec("CREATE TABLE chat_attachments (id INTEGER PRIMARY KEY, bytes BLOB); INSERT INTO chat_attachments VALUES (1, X'00FF10');");
  for (const name of ['access_devices', 'aviamento_categorias', 'aviamentos', 'chat_messages', 'chat_profiles', 'chat_read_states', 'shared_site_state', 'site_downloads']) {
    source.exec(`CREATE TABLE ${name} (id INTEGER PRIMARY KEY)`);
  }
  const db = { prepare(sql) { let args = []; return { bind(...values) { args = values; return this; }, async all() { return { results: source.prepare(sql).all(...args) }; } }; } };
  const auth = moduleLoader()('../app/server/edit-session.ts');
  const secret = 'test-backup-secret';
  const route = moduleLoader({
    '@/app/server/edit-session': auth,
    '@/app/server/runtime-env': { getAlphaCartelasRuntimeEnv: () => ({ EDIT_SESSION_SECRET: secret }) },
    '@/app/server/shared-storage': { getSharedStorage: () => ({ db }), sharedJson: (body, status) => Response.json(body, { status }) },
  })('../app/api/admin/database-export/route.ts');
  const url = 'https://example.test/api/admin/database-export';
  assert.equal((await route.GET(new Request(url))).status, 401);
  const cookie = auth.editSessionCookie(await auth.createEditSessionToken(secret)).split(';')[0];
  const response = await route.GET(new Request(url, { headers: { Cookie: cookie } }));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /ALPHABETO_banco_D1_.*\.sql/);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const backup = await response.text();
  const restored = new DatabaseSync(':memory:');
  restored.exec(backup);
  assert.deepEqual(restored.prepare('SELECT * FROM ficha_library ORDER BY id').all(), source.prepare('SELECT * FROM ficha_library ORDER BY id').all());
  assert.deepEqual(restored.prepare('SELECT * FROM chat_attachments').all(), source.prepare('SELECT * FROM chat_attachments').all());
  assert.equal(restored.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE name = 'ficha_deleted'").get().count, 1);
});
