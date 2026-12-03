import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduleLoader, elements } from './fluxo-test-helpers.mjs';

const entry = { id: 'industrial-library-test', reference: '50.123', title: 'Vestido de verão', updatedAt: '2026-11-06T10:00:00Z', previewUrl: '/api/fichas/file?key=fichas%2Findustrial%2Findustrial-library-test%2F0123456789abcdef01234567.png' };
const text = node => Array.isArray(node) ? node.map(text).join(' ') : node && typeof node === 'object' ? text(node.props?.children) : typeof node === 'string' || typeof node === 'number' ? String(node) : '';
function library(fetch) {
  const hooks = []; const effects = []; const opened = []; const requests = []; let cursor = 0; let dirty = false; let tree; let refreshKey = 0;
  const react = {
    useState(initial) { const i = cursor++; hooks[i] ||= { value: typeof initial === 'function' ? initial() : initial }; return [hooks[i].value, update => { hooks[i].value = typeof update === 'function' ? update(hooks[i].value) : update; dirty = true; }]; },
    useEffect(fn, deps) { const i = cursor++; const old = hooks[i]; if (!old || deps.some((value, n) => !Object.is(value, old.deps[n]))) effects.push(() => { old?.cleanup?.(); hooks[i] = { deps, cleanup: fn() }; }); },
  };
  const { IndustrialFichaLibrary } = moduleLoader({ react }, { AbortController, fetch: (url, options) => { requests.push({ url, options }); return fetch(url, options); } })('../ui/src/components/IndustrialFichaLibrary.tsx');
  const onOpen = id => opened.push(id);
  function render() { let loops = 0; do { dirty = false; cursor = 0; effects.length = 0; tree = IndustrialFichaLibrary({ onOpen, refreshKey }); effects.forEach(run => run()); } while (dirty && ++loops < 10); }
  render();
  return {
    opened, requests, get text() { return text(tree); }, get nodes() { return elements(tree); },
    async settle() { for (let i = 0; i < 6; i++) { await new Promise(resolve => setImmediate(resolve)); if (dirty) render(); } },
    press(label) { const button = elements(tree).find(node => node.type === 'button' && (node.props['aria-label'] === label || text(node).trim() === label)); assert.ok(button, label); button.props.onClick(); render(); },
    search(value) { const input = elements(tree).find(node => node.type === 'input'); input.props.onChange({ target: { value } }); render(); },
    saveCompleted() { refreshKey++; render(); },
    unmount() { hooks.forEach(hook => hook?.cleanup?.()); },
  };
}
test('Biblioteca lists industrial records, previews and opens their original saved IDs', async () => {
  const view = library(async () => Response.json({ ok: true, entries: [entry] })); await view.settle();
  assert.equal(view.requests[0].url, '/api/industrial-fichas'); assert.equal(view.requests[0].options.cache, 'no-store');
  assert.match(view.text, /50\.123/); assert.match(view.text, /Vestido de verão/);
  assert.equal(view.nodes.find(node => node.type === 'img').props.src, entry.previewUrl);
  view.press('Abrir ficha industrial 50.123'); assert.deepEqual(view.opened, [entry.id]);
  view.search('verao'); assert.match(view.text, /Vestido de verão/);
  view.search('não existe'); assert.match(view.text, /Nenhuma ficha industrial encontrada/);
  view.unmount();
});
test('industrial library shows retry after a server error instead of an empty successful library', async () => {
  let fails = true; const view = library(async () => fails ? new Response('Unavailable', { status: 503 }) : Response.json({ ok: true, entries: [] })); await view.settle();
  assert.ok(view.nodes.some(node => node.props.role === 'alert')); assert.doesNotMatch(view.text, /Nenhuma ficha industrial salva/);
  fails = false; view.press('Tentar novamente'); await view.settle(); assert.match(view.text, /Nenhuma ficha industrial salva/); view.unmount();
});
test('an already open Biblioteca refreshes when an in-progress industrial save completes', async () => {
  let entries = [];
  const view = library(async () => Response.json({ ok: true, entries })); await view.settle();
  assert.match(view.text, /Nenhuma ficha industrial salva/);
  entries = [entry]; view.saveCompleted(); await view.settle();
  assert.match(view.text, /50\.123/); assert.match(view.text, /Vestido de verão/);
  view.press('Abrir ficha industrial 50.123'); assert.deepEqual(view.opened, [entry.id]);
  view.unmount();
});
test('the industrial update button reloads references saved by another user', async () => {
  let entries = []; const view = library(async () => Response.json({ ok: true, entries })); await view.settle();
  entries = [entry]; view.press('Atualizar fichas industriais'); await view.settle();
  assert.match(view.text, /50\.123/); view.unmount();
});
