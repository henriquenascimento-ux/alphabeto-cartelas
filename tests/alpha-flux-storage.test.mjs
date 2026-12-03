import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const database = new DatabaseSync(':memory:');
database.exec('CREATE TABLE shared_site_state (key TEXT PRIMARY KEY, payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)');
const db = { prepare(sql) { const statement = database.prepare(sql); let params = []; return {
  bind(...values) { params = values; return this; }, async first() { return statement.get(...params) || null; },
  async all() { return { results: statement.all(...params) }; }, async run() { const result = statement.run(...params); return { meta: { changes: Number(result.changes) } }; },
}; } };
const base = moduleLoader(); const model = base('../ui/src/utils/fluxoFicha.ts');
const workflow = base('../ui/src/alphaFlux/workflow.ts'); const auth = base('../app/server/edit-session.ts');
const secret = 'alpha-flux-test-session-secret'; const token = await auth.createEditSessionToken(secret);
const load = moduleLoader({ '@/app/server/edit-session': auth, '@/app/server/runtime-env': { getAlphaCartelasRuntimeEnv: () => ({ EDIT_SESSION_SECRET: secret }) }, '@/app/server/shared-storage': { getSharedStorage: () => ({ db, bucket: { head: async () => true } }), sharedJson: (body, status = 200) => Response.json(body, { status }) }, '@/ui/src/utils/fluxoFicha': model, '@/ui/src/alphaFlux/workflow': workflow });
const route = load('../app/api/alpha-flux/route.ts'); const fichas = load('../app/api/fluxo-fichas/route.ts'); const prompts = load('../app/api/prompts/route.ts');
const tendencias = load('../app/api/tendencias/route.ts');
const headers = { origin: 'https://alpha.test', cookie: `alpha_cartelas_edit_session=${token}`, 'content-type': 'application/json' };
const request = (path, body, extra = {}) => new Request(`https://alpha.test${path}`, { method: 'POST', headers: { ...headers, ...extra }, body: JSON.stringify(body) });
const board = async () => (await route.GET(new Request('https://alpha.test/api/alpha-flux'))).json();
const save = async (id, project, stamp = null) => { const response = await fichas.POST(request('/api/fluxo-fichas', { id, project, expectedUpdatedAt: stamp })); assert.equal(response.status, 200); return (await response.json()).entry; };
const post = (id, action, stamp = null) => route.POST(request('/api/alpha-flux', { id, action, expectedUpdatedAt: stamp, actorId: 'henrique_nascimento' }));

test('only saved fichas create cards and subsequent edits preserve the same card and creation date', async () => {
  assert.deepEqual((await board()).entries, []);
  const project = model.createFluxoFicha(); Object.assign(project.fields, { reference: 'KANBAN-01', description: 'Vestido', stylist: 'ANA', designer: 'HENRIQUE' });
  const saved = await save('fluxo-kanban', project); const first = (await board()).entries;
  assert.equal(first.length, 1); assert.equal(first[0].id, saved.id); assert.equal(first[0].currentSector, 'pre_ficha');
  const secondProject = structuredClone(project); secondProject.fields.description = 'Vestido revisado';
  const revised = await save(saved.id, secondProject, saved.updatedAt);
  const latest = (await board()).entries; assert.equal(latest.length, 1); assert.equal(latest[0].descComercial, 'Vestido revisado');
  assert.equal(latest[0].rank, first[0].rank); assert.equal(latest[0].dataEntradaEtapa, first[0].dataEntradaEtapa); assert.equal(revised.createdAt, saved.createdAt);
});

test('shared card actions enforce authentication, valid staff and optimistic concurrency', async () => {
  const body = { id: 'fluxo-kanban', action: { type: 'favorite', value: true }, expectedUpdatedAt: null, actorId: 'henrique_nascimento' };
  assert.equal((await route.POST(request('/api/alpha-flux', body, { cookie: '' }))).status, 401);
  assert.equal((await route.POST(request('/api/alpha-flux', body, { origin: 'https://other.test' }))).status, 403);
  assert.equal((await route.POST(request('/api/alpha-flux', { ...body, actorId: 'unknown' }))).status, 400);
  const responses = await Promise.all([post(body.id, body.action), post(body.id, { type: 'comment', text: 'Concorrente' })]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  const current = (await board()).entries[0];
  const commented = await post(current.id, { type: 'comment', title: 'Liberação', text: 'Desenho aprovado' }, current.stateUpdatedAt);
  assert.equal(commented.status, 200); const data = await commented.json();
  assert.equal(data.state.comments[0].anotacao, 'Desenho aprovado');
  assert.equal((await post(current.id, { type: 'move', sectorId: 'missing', rank: 1 }, data.updatedAt)).status, 400);
  const target = workflow.defaultAlphaConfig().sectors[2].id;
  const moved = await post(current.id, { type: 'move', sectorId: target, rank: 12 }, data.updatedAt);
  assert.equal(moved.status, 200);
  const opened = await (await route.GET(new Request(`https://alpha.test/api/alpha-flux?id=${current.id}`))).json();
  assert.equal(opened.state.sectorId, target); assert.equal(opened.state.comments[0].anotacao, 'Desenho aprovado'); assert.equal(opened.state.favorite, true); assert.equal(opened.state.movements.length, 1);
  const report = await (await route.GET(new Request('https://alpha.test/api/alpha-flux?report=1'))).json();
  assert.equal(report.movements.length, 1); assert.equal(report.movements[0].fase, 'pre_ficha');
});

test('reordering and editing global configuration preserves initial stages and rejects occupied or initial column deletion', async () => {
  const config = workflow.defaultAlphaConfig(); const reordered = { ...config, sectors: [...config.sectors.slice(1), config.sectors[0]] };
  const response = await route.POST(request('/api/alpha-flux', { type: 'config', config: reordered, expectedUpdatedAt: null }));
  assert.equal(response.status, 200); const saved = await response.json();
  const project = model.createFluxoFicha(); project.fields.reference = 'KANBAN-02'; await save('fluxo-unmoved', project);
  assert.equal((await board()).entries.find(item => item.id === 'fluxo-unmoved').currentSector, 'pre_ficha');
  const target = (await board()).entries.find(item => item.id === 'fluxo-kanban').currentSector;
  assert.equal((await route.POST(request('/api/alpha-flux', { type: 'config', config: { ...reordered, sectors: reordered.sectors.filter(sector => sector.id !== target) }, expectedUpdatedAt: saved.updatedAt }))).status, 409);
  assert.equal((await route.POST(request('/api/alpha-flux', { type: 'config', config: { ...reordered, sectors: reordered.sectors.filter(sector => sector.id !== 'pre_ficha') }, expectedUpdatedAt: saved.updatedAt }))).status, 400);
  assert.equal((await route.POST(request('/api/alpha-flux', { type: 'config', config: reordered, expectedUpdatedAt: null }))).status, 409);
});

test('deleting a ficha removes its card and history from the board and reports', async () => {
  const entry = await (await fichas.GET(new Request('https://alpha.test/api/fluxo-fichas?id=fluxo-kanban'))).json();
  const response = await fichas.DELETE(new Request(`https://alpha.test/api/fluxo-fichas?id=fluxo-kanban&updatedAt=${encodeURIComponent(entry.entry.updatedAt)}`, { method: 'DELETE', headers }));
  assert.equal(response.status, 200); assert.equal((await board()).entries.some(item => item.id === 'fluxo-kanban'), false);
  assert.equal((await route.GET(new Request('https://alpha.test/api/alpha-flux?id=fluxo-kanban'))).status, 404);
  assert.deepEqual((await (await route.GET(new Request('https://alpha.test/api/alpha-flux?report=1'))).json()).movements, []);
});

test('prompts are shared, retain literal text and reject stale edits and deletes', async () => {
  const body = { id: 'prompt-example', title: 'Estampa', category: 'Infantil', text: 'Flores\nCores: ${azul}', expectedUpdatedAt: null };
  assert.equal((await prompts.POST(request('/api/prompts', body, { cookie: '' }))).status, 401);
  const response = await prompts.POST(request('/api/prompts', body)); assert.equal(response.status, 200); const data = await response.json();
  const list = await (await prompts.GET()).json(); assert.equal(list.entries[0].text, body.text);
  assert.equal((await prompts.POST(request('/api/prompts', { ...body, text: 'Alterado' }))).status, 409);
  assert.equal((await prompts.DELETE(new Request('https://alpha.test/api/prompts?id=prompt-example&updatedAt=2000-01-01', { method: 'DELETE', headers }))).status, 409);
  assert.equal((await prompts.DELETE(new Request(`https://alpha.test/api/prompts?id=prompt-example&updatedAt=${encodeURIComponent(data.entry.updatedAt)}`, { method: 'DELETE', headers }))).status, 200);
});

test('Tendências records reopen after navigation and cannot overwrite a concurrent version', async () => {
  const body = { kind: 'moodboards', entries: [{ id: 'mb-real', titulo: 'Nova coleção', imagens: [], paletaCores: ['#E87716'] }], expectedUpdatedAt: null };
  assert.equal((await tendencias.POST(request('/api/tendencias', body, { cookie: '' }))).status, 401);
  const response = await tendencias.POST(request('/api/tendencias', body)); assert.equal(response.status, 200); const saved = await response.json();
  const reopened = await (await tendencias.GET(new Request('https://alpha.test/api/tendencias?kind=moodboards'))).json();
  assert.equal(reopened.entries[0].titulo, 'Nova coleção');
  assert.equal((await tendencias.POST(request('/api/tendencias', { ...body, entries: [] }))).status, 409);
  assert.equal((await tendencias.POST(request('/api/tendencias', { ...body, entries: [], expectedUpdatedAt: saved.updatedAt }))).status, 200);
  assert.deepEqual((await (await tendencias.GET(new Request('https://alpha.test/api/tendencias?kind=moodboards'))).json()).entries, []);
  assert.equal((await tendencias.POST(request('/api/tendencias', { ...body, kind: 'invalid' }))).status, 400);
});
