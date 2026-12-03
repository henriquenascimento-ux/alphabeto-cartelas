import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const seeds = JSON.parse(readFileSync(new URL('../app/data/prompt-library.json', import.meta.url)));
function setup() {
  const database = new DatabaseSync(':memory:');
  database.exec('CREATE TABLE shared_site_state (key TEXT PRIMARY KEY, payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)');
  const db = { prepare(sql) { const statement = database.prepare(sql); let params = []; return {
    bind(...values) { params = values; return this; }, async first() { return statement.get(...params) || null; },
    async all() { return { results: statement.all(...params) }; }, async run() { const r = statement.run(...params); return { meta: { changes: Number(r.changes) } }; },
  }; } };
  const auth = moduleLoader()('../app/server/edit-session.ts');
  const secret = 'shared-prompts-test-secret';
  const load = moduleLoader({ '@/app/server/edit-session': auth, '@/app/server/runtime-env': { getAlphaCartelasRuntimeEnv: () => ({ EDIT_SESSION_SECRET: secret }) }, '@/app/server/shared-storage': { getSharedStorage: () => ({ db }), sharedJson: (data, status = 200) => Response.json(data, { status }) }, '@/app/server/prompt-library': moduleLoader()('../app/server/prompt-library.ts'), '@/app/data/prompt-library.json': seeds });
  const route = load('../app/api/prompts/library/route.ts');
  const legacy = load('../app/api/prompts/route.ts');
  return { database, route, async legacyWrite(method, body) {
    const token = await auth.createEditSessionToken(secret);
    const query = method === 'DELETE' ? `?id=${body.id}&updatedAt=${encodeURIComponent(body.expectedUpdatedAt)}` : '';
    return legacy[method](new Request(`https://alpha.test/api/prompts${query}`, { method, headers: { 'content-type': 'application/json', origin: 'https://alpha.test', cookie: `alpha_cartelas_edit_session=${token}` }, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) }));
  }, async post(entries, snapshot, options = {}) {
    const token = await auth.createEditSessionToken(secret);
    return route.POST(new Request('https://alpha.test/api/prompts/library', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://alpha.test', cookie: `alpha_cartelas_edit_session=${token}`, ...options }, body: JSON.stringify({ entries, expectedUpdatedAt: snapshot.updatedAt, legacyRevision: snapshot.legacyRevision }) }));
  } };
}

test('the original CSS, embedded logo and all seven complete prompt texts are preserved', () => {
  const html = readFileSync(new URL('../public/prompts/index.html', import.meta.url), 'utf8');
  const reference = JSON.parse(readFileSync(new URL('./prompts-html-reference.json', import.meta.url)));
  const css = html.split('<style>')[1].split('</style>')[0];
  assert.equal(createHash('sha256').update(css).digest('hex'), reference.cssSha256);
  assert.match(html, /class="brand-symbol"><img src="data:image\/png;base64,/);
  const expression = html.match(/const starterPrompts = ([\s\S]*?);\s*const STORAGE/)[1];
  const embedded = JSON.parse(JSON.stringify(vm.runInNewContext('('+expression+')', {}, { timeout: 1000 })));
  assert.deepEqual(embedded, seeds); assert.deepEqual(seeds.map(item => item.id), reference.promptIds);
  assert.ok(seeds.find(item => item.id === 'alphabeto-child-outfit').prompt.length > 27000);
});

test('reading seeds never writes to storage and preserves every long prompt and its sections', async () => {
  const { database, route } = setup();
  const data = await (await route.GET()).json();
  assert.equal(data.entries.length, 7); assert.equal(data.updatedAt, null); assert.equal(data.legacyRevision, '[]');
  for (const seed of seeds) {
    const actual = data.entries.find(item => item.id === seed.id);
    assert.equal(actual.prompt, seed.prompt); assert.equal(actual.negative, seed.negative || ''); assert.equal(actual.notes, seed.notes || '');
  }
  assert.equal(database.prepare('SELECT COUNT(*) AS n FROM shared_site_state').get().n, 0);
});

test('existing prompts are included and a concurrent legacy write cannot be overwritten during the first save', async () => {
  const { database, route, post } = setup();
  const insert = database.prepare('INSERT INTO shared_site_state VALUES (?, ?, ?)');
  insert.run('prompt:prompt-old', JSON.stringify({ title: 'Anterior', category: 'Infantil', text: 'Texto anterior completo' }), '2026-10-10T00:00:00.000Z');
  const before = await (await route.GET()).json();
  assert.equal(before.entries.find(item => item.id === 'prompt-old').prompt, 'Texto anterior completo');
  insert.run('prompt:prompt-new', JSON.stringify({ title: 'Novo', category: '', text: 'Adicionado em outro computador' }), '2026-10-10T00:01:00.000Z');
  assert.equal((await post(before.entries, before)).status, 409);
  const fresh = await (await route.GET()).json(); assert.equal(fresh.entries.length, 9);
  assert.equal((await post(fresh.entries, fresh)).status, 200);
  assert.equal((await (await route.GET()).json()).entries.length, 9);
});

test('the shared library persists every field and rejects unauthenticated, foreign and stale writes', async () => {
  const { route, post } = setup(); const start = await (await route.GET()).json();
  const entries = structuredClone(start.entries);
  Object.assign(entries[0], { title: 'Técnica revisada', tags: ['naïf', 'cor'], favorite: true, prompt: 'Texto literal\n${azul}\n' + entries[0].prompt, negative: 'Sem blur\nSem alterações', notes: 'Observações completas', description: 'Descrição', style: 'Estilo' });
  assert.equal((await post(entries, start, { cookie: '' })).status, 401);
  assert.equal((await post(entries, start, { origin: 'https://other.test' })).status, 403);
  const response = await post(entries, start); assert.equal(response.status, 200); const saved = await response.json();
  assert.deepEqual((await (await route.GET()).json()).entries, entries);
  assert.equal((await post(start.entries, start)).status, 409);
  assert.equal((await post(entries.slice(1), saved)).status, 200);
  assert.equal((await (await route.GET()).json()).entries.some(item => item.id === entries[0].id), false);
  const current = await (await route.GET()).json();
  assert.equal((await post([], current)).status, 200); assert.deepEqual((await (await route.GET()).json()).entries, []);
});

test('old tabs cannot create, edit or delete invisible prompts after the shared library is saved', async () => {
  const { database, route, post, legacyWrite } = setup();
  const old = { id: 'prompt-before', title: 'Anterior', category: 'Infantil', text: 'Texto anterior', expectedUpdatedAt: null };
  const created = await legacyWrite('POST', old); assert.equal(created.status, 200);
  const oldStamp = (await created.json()).entry.updatedAt;
  const start = await (await route.GET()).json();
  assert.equal((await post(start.entries, start)).status, 200);
  for (const [method, body] of [
    ['POST', { ...old, id: 'prompt-after' }],
    ['POST', { ...old, text: 'Alteração invisível', expectedUpdatedAt: oldStamp }],
    ['DELETE', { id: old.id, expectedUpdatedAt: oldStamp }],
  ]) {
    const response = await legacyWrite(method, body); assert.equal(response.status, 409);
    assert.match((await response.json()).message, /reabra|recarregue/i);
  }
  assert.deepEqual((await (await route.GET()).json()).entries, start.entries);
  assert.equal(database.prepare('SELECT payload_json FROM shared_site_state WHERE key = ?').get('prompt:prompt-before').payload_json, JSON.stringify({ title: old.title, category: old.category, text: old.text }));
  assert.equal(database.prepare('SELECT key FROM shared_site_state WHERE key = ?').get('prompt:prompt-after'), undefined);
});

test('invalid imports are rejected without replacing the saved library', async () => {
  const { route, post } = setup(); const start = await (await route.GET()).json();
  assert.equal((await post([...start.entries, start.entries[0]], start)).status, 400);
  assert.equal((await post([{ ...start.entries[0], prompt: 'x'.repeat(120001) }], start)).status, 400);
  assert.equal((await post(Array.from({ length: 30 }, (_, i) => ({ ...start.entries[0], id: `large-${i}`, prompt: '🎨'.repeat(30000) })), start)).status, 413);
  assert.deepEqual((await (await route.GET()).json()).entries, start.entries);
});

function client(fetch) {
  const window = {}; const states = []; const errors = []; const statuses = []; let unauthorized = 0;
  vm.runInNewContext(readFileSync(new URL('../public/prompts/shared-storage.js', import.meta.url), 'utf8'), { window, fetch });
  const store = window.AlphaPromptsStorage.create({ initialRecords: [], normalize: value => structuredClone(value), onRecords: records => states.push(records), onStatus: status => statuses.push(status), onError: error => errors.push(error), onUnauthorized: () => unauthorized++ });
  return { store, states, errors, statuses, unauthorized: () => unauthorized };
}

test('a GET started before opening an editor cannot change the version behind its draft', async () => {
  let release; let defer = false;
  const original = { entries: [{ id: 'A', prompt: 'Original' }], updatedAt: 'v1', legacyRevision: null };
  const c = client(async () => {
    if (defer) return new Promise(resolve => { release = () => resolve(Response.json({ entries: [{ id: 'A', prompt: 'Mudou em outro computador' }], updatedAt: 'v2', legacyRevision: null })); });
    return Response.json(original);
  });
  await c.store.load(); defer = true; const pending = c.store.load(); c.store.pauseReads(); release(); await pending;
  assert.equal(c.store.snapshot.updatedAt, 'v1'); assert.equal(c.store.snapshot.entries[0].prompt, 'Original');
});

test('successful writes ignore old reads and failed saves preserve the accepted records and version', async () => {
  let release; let defer = false; let fail = false; const posts = [];
  const c = client(async (_path, options = {}) => {
    if (options.method === 'POST') {
      const body = JSON.parse(options.body); posts.push(body);
      if (fail) return Response.json({ message: 'Conflito' }, { status: 409 });
      return Response.json({ entries: body.entries, updatedAt: 'v2', legacyRevision: null });
    }
    if (defer) return new Promise(resolve => { release = () => resolve(Response.json({ entries: [{ id: 'A' }], updatedAt: 'v1', legacyRevision: '[]' })); });
    return Response.json({ entries: [{ id: 'A' }], updatedAt: 'v1', legacyRevision: '[]' });
  });
  await c.store.load(); defer = true; const pending = c.store.load();
  assert.equal(await c.store.save(previous => [...previous, { id: 'B' }]), true);
  release(); await pending; assert.deepEqual(c.store.snapshot.entries.map(item => item.id), ['A', 'B']);
  assert.equal(posts[0].expectedUpdatedAt, 'v1');
  fail = true; assert.equal(await c.store.save([{ id: 'Lost' }]), false);
  assert.deepEqual(c.store.snapshot.entries.map(item => item.id), ['A', 'B']); assert.equal(c.store.snapshot.updatedAt, 'v2');
  assert.equal(c.store.writing, false); assert.equal(c.errors.at(-1), 'Conflito');
});

test('a save requires loaded records and expired authorization requests the site unlock without accepting edits', async () => {
  let posted = 0;
  const c = client(async (_path, options = {}) => {
    if (options.method === 'POST') { posted++; return Response.json({ message: 'Libere a edição' }, { status: 401 }); }
    return Response.json({ entries: [{ id: 'A' }], updatedAt: null, legacyRevision: '[]' });
  });
  assert.equal(await c.store.save([]), false); assert.equal(posted, 0);
  await c.store.load(); assert.equal(await c.store.save([{ id: 'B' }]), false);
  assert.equal(c.unauthorized(), 1); assert.equal(c.store.snapshot.entries[0].id, 'A');
});

async function htmlController() {
  const nodes = new Map(); const listeners = {}; const windowListeners = {}; const parentMessages = []; const copied = []; let fail = true; let failStatus = 503; const posts = [];
  const makeNode = id => {
    const classes = new Set();
    return { id, value: '', textContent: '', innerHTML: '', disabled: false, style: {}, hidden: false, isConnected: true,
      classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name), toggle(name, on) { if (on ?? !classes.has(name)) classes.add(name); else classes.delete(name); } },
      setAttribute() {}, addEventListener() {}, focus() {}, reset() {}, reportValidity: () => true,
    };
  };
  const get = id => { if (!nodes.has(id)) nodes.set(id, makeNode(id)); return nodes.get(id); };
  const document = { body: makeNode('body'), activeElement: null, visibilityState: 'visible',
    getElementById: get, querySelector: get, querySelectorAll: () => [...nodes.values()], addEventListener: (name, callback) => { listeners[name] = callback; },
  };
  const initial = { entries: moduleLoader()('../app/server/prompt-library.ts').parsePromptLibrary(seeds), updatedAt: null, legacyRevision: '[]' };
  const context = vm.createContext({ document, location: { origin: 'https://alpha.test' }, innerWidth: 1200,
    parent: { postMessage(message) { parentMessages.push(message); } }, addEventListener(name, callback) { (windowListeners[name] ||= []).push(callback); }, localStorage: { getItem: () => 'dark', setItem() {} },
    crypto: { randomUUID: () => 'new-prompt-id' }, navigator: { clipboard: { writeText: async value => copied.push(value) } },
    setTimeout: () => 1, clearTimeout() {}, setInterval() {}, console,
    fetch: async (_path, options = {}) => {
      if (options.method === 'POST') {
        const body = JSON.parse(options.body); posts.push(body);
        if (fail) return Response.json({ message: 'Falha de teste: conteúdo preservado' }, { status: failStatus });
        return Response.json({ entries: body.entries, updatedAt: '2026-10-10T00:30:00.000Z', legacyRevision: null });
      }
      return Response.json(initial);
    },
  });
  context.window = context;
  vm.runInContext(readFileSync(new URL('../public/prompts/shared-storage.js', import.meta.url), 'utf8'), context);
  const html = readFileSync(new URL('../public/prompts/index.html', import.meta.url), 'utf8');
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);
  await vm.runInContext('sharedLibrary.load()', context); vm.runInContext('canEdit = true', context);
  return { context, get, document, copied, posts, listeners, parentMessages, expire() { failStatus = 401; }, succeed() { fail = false; }, authorize() {
    for (const receive of windowListeners.message) receive({ source: context.parent, origin: 'https://alpha.test', data: { type: 'alpha-prompts:context', canEdit: true, dark: true } });
  } };
}

test('the actual HTML editor retains a failed draft and later saves and copies the complete long text', async () => {
  const c = await htmlController();
  const id = 'alphabeto-child-outfit'; const original = seeds.find(item => item.id === id).prompt;
  vm.runInContext(`openEditor('${id}')`, c.context);
  assert.equal(c.get('fieldPrompt').value, original);
  const draft = original + '\nLiteral: ${laranja}'; c.get('fieldPrompt').value = draft;
  c.get('fieldNegative').value = 'Sem deformações'; c.get('fieldNotes').value = 'Notas da equipe';
  await vm.runInContext('saveEditor({preventDefault(){}})', c.context);
  assert.equal(c.get('editorScrim').classList.contains('show'), true);
  assert.equal(c.get('fieldPrompt').value, draft);
  assert.equal(vm.runInContext(`getPrompt('${id}').prompt`, c.context), original);
  assert.equal(c.posts[0].entries.find(item => item.id === id).prompt, draft);
  c.succeed(); await vm.runInContext('saveEditor({preventDefault(){}})', c.context);
  assert.equal(c.get('editorScrim').classList.contains('show'), false);
  assert.equal(vm.runInContext(`getPrompt('${id}').notes`, c.context), 'Notas da equipe');
  vm.runInContext(`copyPrompt('${id}')`, c.context); assert.equal(c.copied.at(-1), draft);
});

test('the actual HTML delete confirmation stays open on failure and removes the item only after acceptance', async () => {
  const c = await htmlController(); vm.runInContext("deletePrompt('gouache-original')", c.context);
  const click = () => c.listeners.click({ target: { closest: () => ({ dataset: { action: 'confirm' } }) } });
  await click(); assert.equal(c.get('confirmScrim').classList.contains('show'), true);
  assert.equal(vm.runInContext("Boolean(getPrompt('gouache-original'))", c.context), true);
  c.succeed(); await click(); assert.equal(c.get('confirmScrim').classList.contains('show'), false);
  assert.equal(vm.runInContext("Boolean(getPrompt('gouache-original'))", c.context), false);
});

test('an expired session retains the HTML draft and saves it after the parent restores editing', async () => {
  const c = await htmlController(); c.expire();
  vm.runInContext("openEditor('gouache-original')", c.context);
  const draft = c.get('fieldPrompt').value + '\nRascunho durante sessão expirada';
  c.get('fieldPrompt').value = draft;
  await vm.runInContext('saveEditor({preventDefault(){}})', c.context);
  assert.equal(c.get('editorScrim').classList.contains('show'), true);
  assert.equal(c.get('fieldPrompt').value, draft);
  assert.equal(vm.runInContext('canEdit', c.context), false);
  const unlock = c.parentMessages.findLast(message => message.type === 'alpha-prompts:unlock');
  assert.equal(unlock.expired, true);
  c.authorize(); c.succeed(); await vm.runInContext('saveEditor({preventDefault(){}})', c.context);
  assert.equal(c.get('editorScrim').classList.contains('show'), false);
  assert.equal(vm.runInContext("getPrompt('gouache-original').prompt", c.context), draft);
});

test('the React iframe bridge reports expiry and resends authorization after reauthentication', () => {
  const listeners = new Set(); const sent = []; const effects = []; let cleanup = []; let unlocked = true;
  const child = { postMessage: message => sent.push(message) }; const frame = { current: { contentWindow: child } };
  const window = { location: { origin: 'https://alpha.test' }, addEventListener: (_name, fn) => listeners.add(fn), removeEventListener: (_name, fn) => listeners.delete(fn) };
  const react = { useRef: () => frame, useCallback: fn => fn, useEffect: fn => effects.push(fn) };
  const View = moduleLoader({ react }, { window })('../ui/src/components/PromptsView.tsx').default;
  const render = () => {
    cleanup.forEach(fn => fn?.()); effects.length = 0;
    View({ isAdminUnlocked: unlocked, isDarkMode: true, onSetDarkMode() {}, onRequestAdminUnlock(expired) { if (expired) unlocked = false; } });
    cleanup = effects.map(fn => fn());
  };
  render(); assert.equal(sent.at(-1).canEdit, true);
  for (const receive of listeners) receive({ source: {}, origin: window.location.origin, data: { type: 'alpha-prompts:unlock', expired: true } });
  assert.equal(unlocked, true);
  for (const receive of listeners) receive({ source: child, origin: 'https://untrusted.test', data: { type: 'alpha-prompts:unlock', expired: true } });
  assert.equal(unlocked, true);
  for (const receive of listeners) receive({ source: child, origin: window.location.origin, data: { type: 'alpha-prompts:unlock', expired: true } });
  assert.equal(unlocked, false); render(); assert.equal(sent.at(-1).canEdit, false);
  unlocked = true; render(); assert.equal(sent.at(-1).canEdit, true);
  cleanup.forEach(fn => fn?.()); assert.equal(listeners.size, 0);
});
