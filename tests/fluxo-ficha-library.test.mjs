import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduleLoader, elements } from './fluxo-test-helpers.mjs';

const entry = (id, reference, title, collection = 'Coleção Verão', stage = 'Estilo') => ({
  id, reference, title, collection, stage, updatedAt: '2026-10-10T02:52:00.000Z',
});
const a = entry('fluxo-library-a', '4F-66422A', 'Conjunto regata e short');
const b = entry('fluxo-library-b', '5C-66008A', 'Vestido infantil', 'Coleção Inverno', 'Costura');
const textContent = node => Array.isArray(node) ? node.map(textContent).join(' ') : node && typeof node === 'object' ? textContent(node.props?.children) : typeof node === 'string' || typeof node === 'number' ? String(node) : '';

// Run the real library component, replacing only React scheduling and HTTP.
function library(fetch) {
  const hooks = []; const effects = []; const opened = []; const requests = [];
  let cursor = 0; let dirty = false; let tree; let active = true;
  const effect = (fn, deps) => {
    const i = cursor++; const old = hooks[i];
    if (!old || !deps || deps.some((value, n) => !Object.is(value, old.deps[n]))) effects.push(() => { old?.cleanup?.(); hooks[i] = { deps, cleanup: fn() }; });
  };
  const react = {
    useRef(initial) { const i = cursor++; return hooks[i] ||= { current: initial }; },
    useState(initial) { const i = cursor++; hooks[i] ||= { value: typeof initial === 'function' ? initial() : initial }; return [hooks[i].value, update => { const next = typeof update === 'function' ? update(hooks[i].value) : update; if (!Object.is(next, hooks[i].value)) { hooks[i].value = next; dirty = true; } }]; },
    useEffect: effect,
    useMemo(fn, deps) { const i = cursor++; const old = hooks[i]; if (!old || deps.some((value, n) => !Object.is(value, old.deps[n]))) hooks[i] = { deps, value: fn() }; return hooks[i].value; },
    useCallback(fn, deps) { return react.useMemo(() => fn, deps); },
  };
  const { FluxoFichaLibraryView } = moduleLoader({ react }, { AbortController, fetch: (path, options) => { requests.push({ path, options }); return fetch(path, options); } })('../ui/src/components/FluxoFichaLibraryView.tsx');
  const onOpenFicha = (id, mode) => opened.push({ id, mode });
  function render() {
    let loops = 0;
    do { dirty = false; cursor = 0; effects.length = 0; tree = FluxoFichaLibraryView({ isActive: active, onOpenFicha }); for (const run of [...effects]) run(); } while (dirty && ++loops < 10);
  }
  render();
  return {
    opened, requests,
    get text() { return textContent(tree); },
    get refs() { return elements(tree).filter(node => node.type === 'button' && node.props['aria-label']?.startsWith('Abrir referência ')).map(node => node.props['aria-label'].slice(17)); },
    async settle() { for (let i = 0; i < 6; i++) { await new Promise(resolve => setImmediate(resolve)); if (dirty) render(); } },
    press(label) { const button = elements(tree).find(node => node.type === 'button' && (node.props['aria-label'] === label || textContent(node).trim() === label)); assert.ok(button, label); if (!button.props.disabled) button.props.onClick(); render(); },
    change(label, value) { const control = elements(tree).find(node => node.props['aria-label'] === label); assert.ok(control, label); control.props.onChange({ target: { value } }); render(); },
    setActive(value) { active = value; render(); },
    unmount() { hooks.forEach(hook => hook?.cleanup?.()); },
  };
}

test('the library lists real saved references and opens their saved IDs in the editor', async () => {
  const view = library(async () => Response.json({ ok: true, entries: [a, b] }));
  assert.deepEqual(view.refs, []); await view.settle();
  assert.deepEqual(view.refs, [a.reference, b.reference]);
  assert.match(view.text, /Conjunto regata e short/); assert.match(view.text, /Coleção Inverno/);
  view.press(`Abrir referência ${b.reference}`);
  view.press('Nova referência');
  assert.deepEqual(view.opened, [{ id: b.id, mode: undefined }, { id: undefined, mode: 'new' }]);
  assert.equal(view.requests[0].path, '/api/fluxo-fichas'); assert.equal(view.requests[0].options.cache, 'no-store');
  view.unmount();
});

test('reference, description and collection search combine with the stage filter and ignore accents', async () => {
  const view = library(async () => Response.json({ entries: [a, b] })); await view.settle();
  for (const query of ['4f-66422', 'regata', 'colecao verao']) {
    view.change('Buscar referência, descrição ou coleção', query); assert.deepEqual(view.refs, [a.reference]);
  }
  view.change('Buscar referência, descrição ou coleção', 'infantil');
  view.change('Filtrar por etapa', 'Costura'); assert.deepEqual(view.refs, [b.reference]);
  view.change('Filtrar por etapa', 'Estilo'); assert.deepEqual(view.refs, []); assert.match(view.text, /Nenhuma referência encontrada/);
  view.unmount();
});

test('returning after saving reloads the shared library and does not invent empty-state records', async () => {
  let saved = [];
  const view = library(async () => Response.json({ entries: saved })); await view.settle();
  assert.deepEqual(view.refs, []); assert.match(view.text, /Nenhuma referência salva/);
  view.setActive(false); saved = [a]; view.setActive(true); await view.settle();
  assert.deepEqual(view.refs, [a.reference]); assert.equal(view.requests.length, 2);
  assert.ok(view.requests.every(request => !request.options.method || request.options.method === 'GET'));
  view.unmount();
});

test('a late response from a previous visit cannot replace the freshly loaded saved references', async () => {
  let release; let count = 0;
  const view = library(async () => ++count === 1 ? new Promise(resolve => { release = resolve; }) : Response.json({ entries: [b] }));
  view.setActive(false); assert.equal(view.requests[0].options.signal.aborted, true);
  view.setActive(true); await view.settle(); assert.deepEqual(view.refs, [b.reference]);
  release(Response.json({ entries: [a] })); await view.settle(); assert.deepEqual(view.refs, [b.reference]);
  view.unmount(); assert.equal(view.requests.at(-1).options.signal.aborted, true);
});

test('a failed refresh retains accepted saved references and can recover without losing the library', async () => {
  let fail = false;
  const view = library(async () => fail ? Response.json({ message: 'Biblioteca temporariamente indisponível.' }, { status: 503 }) : Response.json({ entries: [a] }));
  await view.settle(); fail = true; view.press('Atualizar biblioteca'); await view.settle();
  assert.deepEqual(view.refs, [a.reference]); assert.match(view.text, /Biblioteca temporariamente indisponível/);
  fail = false; view.press('Atualizar biblioteca'); await view.settle();
  assert.deepEqual(view.refs, [a.reference]); assert.doesNotMatch(view.text, /Biblioteca temporariamente indisponível/);
  view.unmount();
});
