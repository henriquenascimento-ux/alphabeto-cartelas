import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduleLoader } from './fluxo-test-helpers.mjs';

test('creator fit stays visible while the mobile viewport is temporarily shorter than its padding', () => {
  const { fichaCarouselFit } = moduleLoader()('../ui/src/utils/fichaCarouselLayout.ts');
  for (const height of [1, 8, 16]) {
    const scale = fichaCarouselFit(361, height, 1123, 1);
    assert.ok(scale > 0, `a ${height}px intermediate viewport must not collapse the sheet to 0%`);
    assert.ok(794 * scale <= (361 - 16) * .98 + .01, 'the fallback still fits the available width');
  }
});

// Exercise the actual editors across commits, with the native DOM/Animation API
// replaced at the boundary. This checks navigation and animation lifecycles;
// it is not a browser rendering test.
function editor(kind = 'fluxo', count = 3, reducedMotion = false, groupedSiblings = false, layout = {}, options = {}) {
  let cursor = 0; let dirty = false; let selected = 0; let tree; let scale = .62;
  let stageWidth = layout.width || 1256; let stageHeight = layout.height || 700;
  const resizeObservers = new Set();
  const hooks = []; const effects = []; const animations = []; const ghosts = [];
  const nodes = new Map(); const listeners = new Map();
  function node(key) {
    if (nodes.has(key)) return nodes.get(key);
    const element = { key, dataset: {}, inert: false, offsetHeight: ['previous', 'next'].includes(key) ? layout.sideHeight || 1123 : 1123, style: { visibility: '' },
      getBoundingClientRect: () => ({ width: stageWidth, height: key === 'current' ? 1123 * scale : stageHeight }),
      querySelector: selector => [...nodes.values()].find(item => selector.includes(item.dataset.fichaPosition || '__missing__')) || null,
      querySelectorAll: () => [...nodes.values()].filter(item => item.dataset.fichaPosition && !item.dataset.fichaGhost),
      setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; },
      cloneNode() { return { ...this, dataset: { ...this.dataset }, style: { ...this.style }, remove() { const i = ghosts.indexOf(this); if (i >= 0) ghosts.splice(i, 1); } }; },
      appendChild(ghost) { ghosts.push(ghost); },
      animate(frames, options) {
        let resolve; let reject;
        const animation = { element: this, frames, options, cancelled: false, finished: new Promise((yes, no) => { resolve = yes; reject = no; }),
          finish: () => resolve(), cancel() { this.cancelled = true; reject(new Error('cancelled')); } };
        animations.push(animation); return animation;
      },
    };
    nodes.set(key, element); return element;
  }
  const effect = (fn, deps) => {
    const index = cursor++; const old = hooks[index];
    if (!old || !deps || deps.some((value, i) => !Object.is(value, old.deps[i]))) {
      effects.push(() => { old?.cleanup?.(); hooks[index] = { deps, cleanup: fn() }; });
    }
  };
  const react = {
    useRef(value) { const i = cursor++; return hooks[i] ||= { current: value }; },
    useState(value) {
      const i = cursor++; hooks[i] ||= { value: typeof value === 'function' ? value() : value };
      return [hooks[i].value, update => { const next = typeof update === 'function' ? update(hooks[i].value) : update; if (!Object.is(next, hooks[i].value)) { hooks[i].value = next; dirty = true; } }];
    },
    useEffect: effect, useLayoutEffect: effect,
    useMemo(fn, deps) { const i = cursor++; const old = hooks[i]; if (!old || deps.some((value, n) => !Object.is(value, old.deps[n]))) hooks[i] = { deps, value: fn() }; return hooks[i].value; },
    useCallback(fn, deps) { return react.useMemo(() => fn, deps); }, useEffectEvent: fn => fn,
  };
  const window = { matchMedia: () => ({ matches: reducedMotion }),
    addEventListener(name, fn) { (listeners.get(name) || listeners.set(name, new Set()).get(name)).add(fn); },
    removeEventListener(name, fn) { listeners.get(name)?.delete(fn); },
  };
  const requests = []; const selections = []; const toasts = [];
  const stamp = '2026-10-10T01:00:00.000Z';
  const load = moduleLoader({ react, '../utils/fluxoFichaDraft': {
    readFluxoDraft: async () => ({ id: fichas[0].id, project: projects[0], updatedAt: stamp, dirty: false }), writeFluxoDraft: async () => {},
  } }, { window, ResizeObserver: class {
    constructor(callback) { this.callback = callback; }
    observe() { resizeObservers.add(this); }
    disconnect() { resizeObservers.delete(this); }
  }, AbortController, setTimeout: () => 1, clearTimeout() {},
    fetch: async path => {
      requests.push(path);
      if (path.includes('/modelos/')) return Response.json([]);
      const recordId = new URL(path, 'https://alpha.test').searchParams.get('id');
      if (!recordId) return Response.json({ entries: fichas.map(item => ({ id: item.id, reference: item.code, title: '', stage: 'Estilo', collection: '', updatedAt: stamp })) });
      // Hold a reload of A: the sheet just left must remain visible without it.
      if (recordId === 'ficha-0') return new Promise(() => {});
      const i = fichas.findIndex(item => item.id === recordId);
      return Response.json({ entry: { id: recordId, project: projects[i], updatedAt: stamp } });
    },
  });
  const model = load('../ui/src/utils/fluxoFicha.ts');
  const projects = Array.from({ length: count }, (_, i) => { const p = model.createFluxoFicha(); p.fields.reference = `REF-${i}`; p.fields.description = `Descrição completa ${i}`; return p; });
  if (kind === 'fluxo-view') projects[0].photos = Array.from({ length: 6 }, (_, i) => ({ src: null, caption: `Foto ${i + 1}` }));
  const fichas = Array.from({ length: count }, (_, i) => ({
    id: `ficha-${i}`, code: kind === 'criar' ? groupedSiblings && i % 2 ? 'OUTRA-REF' : 'REF-0' : `REF-${i}`,
    ...(kind === 'criar' ? { referenceId: groupedSiblings && i % 2 ? 'reference-other' : 'reference-0' } : {}),
    displayOrder: i, placement: 'FRENTE', colors: [], observations: `Dados completos ${i}`,
    ...(i === 0 && options.savedGrade ? { grade: options.savedGrade } : {}),
  }));
  const savedFichas = structuredClone(fichas);
  const Component = kind === 'fluxo-view' ? load('../ui/src/components/FluxoFichasView.tsx').FluxoFichasView : kind === 'fluxo' ? load('../ui/src/components/FluxoFichaWorkspace.tsx').FluxoFichaWorkspace : load('../ui/src/components/FichaEditorView.tsx').FichaEditorView;
  function walk(element, fn) {
    if (Array.isArray(element)) { element.forEach(item => walk(item, fn)); return; }
    if (!element || typeof element !== 'object') return;
    fn(element); walk(element.props?.children, fn);
  }
  function labelText(element) {
    if (Array.isArray(element)) return element.map(labelText).join('');
    if (typeof element === 'string' || typeof element === 'number') return String(element);
    return element && typeof element === 'object' ? labelText(element.props?.children) : '';
  }
  const siblings = () => groupedSiblings ? fichas.filter(ficha => ficha.referenceId === fichas[selected].referenceId) : fichas;
  const page = index => ({ id: `ficha-0:pagina-${index}`, reference: projects[0].fields.reference, project: projects[0], index,
    tab: ['ficha', 'fotos', 'complementos'][index], photoPage: 0, label: ['Ficha da peça', 'Fotos', 'Materiais e medidas'][index] });
  const props = () => kind === 'fluxo-view' ? {
    isActive: true, isAdminUnlocked: true, onRequestAdminUnlock() {}, onShowToast() {}, palettes: [], printerOverrides: {}, activePrinterId: 'cores-digitais',
  } : kind === 'fluxo' ? {
    activeId: page(selected).id, project: projects[0], index: selected, count, tab: page(selected).tab, photoPage: 0, busy: false,
    previous: page((selected - 1 + count) % count), next: page((selected + 1) % count),
    onPrevious() { selected = (selected - 1 + count) % count; render(); }, onNext() { selected = (selected + 1) % count; render(); }, actions: null, exports: null, children: null,
  } : {
    currentFicha: fichas[selected], siblingFichas: siblings(), currentFichaIndex: siblings().findIndex(ficha => ficha.id === fichas[selected].id), allFichas: savedFichas,
    onSelectFicha(ficha) { selections.push(ficha); selected = fichas.findIndex(item => item.id === ficha.id); render(); },
    onSelectSiblingFicha(index) { selected = fichas.findIndex(item => item.id === siblings()[index].id); render(); },
    onUpdateFicha(ficha) { fichas[selected] = ficha; render(); }, onSaveFicha: options.onSaveFicha || (async () => {}), onDeleteFicha: options.onDeleteFicha,
    onNewFicha() {}, onDuplicateCombination() {}, onToggleSublimation() {}, mode: options.mode, onGoToLibrary: options.onGoToLibrary,
    palettes: [], printerOverrides: {}, activePrinterName: 'Digital', onShowToast(message, type) { toasts.push(message); options.onShowToast?.(message, type); },
  };
  function render() {
    let loops = 0;
    do {
      dirty = false; cursor = 0; effects.length = 0; tree = Component(props());
      walk(tree, item => {
        const p = item.props || {}; const className = p.className || '';
        if (typeof p.style?.zoom === 'number') scale = p.style.zoom;
        const position = p['data-ficha-position'];
        const key = position || (className.includes('fluxo-featured') ? 'current' : className.includes('preview-anchor') || className.includes('ficha-orbit') ? 'anchor' : 'viewport');
        const element = node(key);
        if (position) element.dataset.fichaPosition = position;
        if (p.ref && typeof p.ref === 'object') p.ref.current = element;
      });
      const text = (element, position) => {
        if (Array.isArray(element)) { element.forEach(item => text(item, position)); return; }
        if (!element || typeof element !== 'object') return;
        const p = element.props || {}; position = p['data-ficha-position'] || position;
        if (position && (p.ficha || p.project)) node(position).textContent = p.ficha?.observations || p.project?.fields.description;
        text(p.children, position);
      };
      text(tree);
      for (const run of [...effects]) run();
    } while (dirty && ++loops < 8);
  }
  render();
  return { animations, ghosts, nodes, requests, selections, toasts, get selected() { return selected; },
    button(label) { let result; walk(tree, item => { if (item.type === 'button' && (item.props.id === label || labelText(item) === label)) result = item; }); return result; },
    async press(label) { const button = this.button(label); assert.ok(button); if (!button.props.disabled) { const result = button.props.onClick(); render(); await result; render(); } },
    counter() { let result; walk(tree, item => { const text = labelText(item); if (item.type === 'span' && /^Ficha \d+ de \d+$/.test(text)) result = text; }); return result; },
    anchorStyle() { let result; walk(tree, item => { if (item.props?.className?.split(' ').includes('ficha-orbit')) result = item.props.style; }); return result; },
    boxStyle() { let result; walk(tree, item => { if (item.props?.className?.split(' ').includes('ficha-carousel-box')) result = item.props.style; }); return result; },
    resize(width, height) { stageWidth = width; stageHeight = height; for (const observer of [...resizeObservers]) observer.callback(); render(); },
    zoom100() { let button; walk(tree, item => { if (item.type === 'button' && item.props.children === '100% A4') button = item; }); assert.ok(button); button.props.onClick(); render(); },
    previews() {
      const result = {};
      const visit = (element, position) => {
        if (Array.isArray(element)) { element.forEach(item => visit(item, position)); return; }
        if (!element || typeof element !== 'object') return;
        const p = element.props || {}; position = p['data-ficha-position'] || position;
        if (p.ficha) result[position] = p.ficha.id;
        visit(p.children, position);
      };
      visit(tree); return result;
    },
    workspace() { let result; walk(tree, item => { if (item.type?.name === 'FluxoFichaWorkspace') result = item; }); return result.props; },
    form() { let result; walk(tree, item => { if (item.type?.name === 'FluxoFichaSheet' && item.props.presentation === 'form') result = item; }); return result.props; },
    confirmation() { let result; walk(tree, item => { if (item.type?.name === 'ConfirmAction') result = item; }); return result; },
    pageSelector() { let result; walk(tree, item => { if (item.type === 'select' && item.props['aria-label'] === 'Página da referência') result = item; }); return result; },
    addPhoto() {
      let button;
      walk(tree, item => { if (item.type === 'button' && JSON.stringify(item.props.children).includes('Adicionar foto')) button = item; });
      assert.ok(button); if (!button.props.disabled) button.props.onClick();
    },
    async settle() { for (let i = 0; i < 8; i++) { await new Promise(resolve => setImmediate(resolve)); if (dirty) render(); } },
    click(direction) {
      let button;
      const label = kind === 'fluxo' ? direction > 0 ? 'próxima página' : 'página anterior' : direction > 0 ? 'próxima ficha' : 'ficha anterior';
      walk(tree, item => { if (item.type === 'button' && item.props['aria-label']?.toLowerCase() === label) button = item; });
      assert.ok(button); if (!button.props.disabled) button.props.onClick();
    },
    key(direction, tagName = 'DIV') { for (const listener of [...(listeners.get('keydown') || [])]) listener({ key: direction > 0 ? 'ArrowRight' : 'ArrowLeft', target: { tagName, isContentEditable: false }, preventDefault() {} }); },
    gradeControl() { let result; walk(tree, item => { if (item.type === 'select' && item.props.id === 'ficha-grade') result = item; }); return result; },
    side(direction) { let preview; walk(tree, item => { if (item.props?.['data-ficha-position'] === (direction > 0 ? 'next' : 'previous')) preview = item; }); assert.ok(preview); preview.props.onClick(); },
    edit() { projects[selected].fields.description = 'Rascunho preservado'; fichas[selected].observations = 'Rascunho preservado'; render(); },
    async finish() { animations.filter(item => !item.cancelled).forEach(item => item.finish()); await new Promise(resolve => setImmediate(resolve)); },
    unmount() { hooks.forEach(hook => hook?.cleanup?.()); },
  };
}

test('the Grade selector retains imported values and saves the chosen grade on the current sheet', async () => {
  const saved = [];
  const c = editor('criar', 3, false, {}, false, {
    savedGrade: '4-6-8',
    onSaveFicha: async ficha => { saved.push(ficha); },
  });
  const control = c.gradeControl();
  assert.equal(control.props.value, '4-6-8');
  assert.deepEqual(Array.from(control.props.children.flat().filter(Boolean), option => option.props.value),
    ['4-6-8', '2-4-6-8-10-12', 'P-M-G-GG', 'M-G-GG-EX', 'P-M-G', '3-6 / 6-9 / 9-12 / 12-18', 'Único']);
  c.key(1, 'SELECT');
  assert.equal(c.selected, 0);
  control.props.onChange({ target: { value: '3-6 / 6-9 / 9-12 / 12-18' } });
  assert.equal(c.gradeControl().props.value, '3-6 / 6-9 / 9-12 / 12-18');
  await c.press('Salvar');
  assert.equal(saved[0].grade, '3-6 / 6-9 / 9-12 / 12-18');
  c.click(1);
  assert.equal(c.gradeControl().props.value, '2-4-6-8-10-12');
  c.unmount();
});

for (const kind of ['criar', 'fluxo']) {
  test(`${kind}: sheets slide horizontally without tilt or faded text and release their motion layers afterward`, async () => {
    const c = editor(kind); assert.equal(c.animations.length, 0);
    assert.ok(c.anchorStyle().zoom > 0, 'fit uses layout zoom instead of scaling a composited sheet');
    assert.equal(c.anchorStyle().transform, undefined);
    c.click(1); assert.equal(c.selected, 1);
    assert.ok(c.animations.length >= 3, 'the three sheets must move together');
    const current = c.animations.find(item => item.element.dataset.fichaPosition === 'current');
    assert.match(current.frames[0].transform, /translate\([1-9]\d*(\.\d+)?px/);
    assert.equal(current.frames.at(-1).transform, 'none');
    for (const frame of current.frames) { assert.doesNotMatch(frame.transform, /rotate|perspective|translate3d/); assert.equal(frame.opacity, 1); }
    await c.finish(); assert.ok(c.animations.every(animation => animation.cancelled)); c.unmount();
  });
}

test('previous and next keep their direction when two pages wrap around', async () => {
  const c = editor('fluxo', 2);
  c.click(-1); assert.equal(c.selected, 1);
  const previous = c.animations.find(item => item.element.dataset.fichaPosition === 'current');
  assert.ok(previous, 'previous navigation must animate');
  assert.match(previous.frames[0].transform, /translate\(-[1-9]/);
  await c.finish(); const before = c.animations.length;
  c.click(1); assert.equal(c.selected, 0);
  assert.match(c.animations.slice(before).find(item => item.element.dataset.fichaPosition === 'current').frames[0].transform, /translate\([1-9]/);
  await c.finish(); c.unmount();
});

test('typing in the same reference and reduced-motion navigation never replay the carousel', () => {
  const c = editor('criar'); c.edit(); assert.equal(c.animations.length, 0); c.unmount();
  const reduced = editor('fluxo', 3, true); reduced.click(1); assert.equal(reduced.selected, 1); assert.equal(reduced.animations.length, 0); reduced.unmount();
  const single = editor('criar', 1); single.click(1); assert.equal(single.selected, 0); assert.equal(single.animations.length, 0); single.unmount();
});

test('rapid navigation cancels old motion and removes temporary sheets after completion or unmount', async () => {
  const c = editor('fluxo'); c.click(1); const first = c.animations.slice();
  assert.ok(first.length >= 3); c.click(1); assert.equal(c.selected, 2);
  assert.ok(first.every(item => item.cancelled));
  assert.equal(c.ghosts.find(copy => copy.key === 'previous').style.visibility, 'visible');
  await c.finish(); assert.equal(c.ghosts.length, 0); assert.notEqual(c.nodes.get('anchor').dataset.fichaMoving, 'true');
  c.click(-1); const pending = c.animations.filter(item => !item.cancelled); c.unmount();
  assert.ok(pending.every(item => item.cancelled)); assert.equal(c.ghosts.length, 0);
  assert.equal(c.nodes.get('previous').style.visibility, '');
  assert.equal(c.nodes.get('next').style.visibility, '');
});

test('the outgoing central snapshot preserves a draft during motion and releases the saved side preview afterward', async () => {
  const c = editor('fluxo'); c.edit(); c.click(1);
  const outgoing = c.ghosts.find(copy => copy.key === 'current');
  assert.ok(outgoing); assert.equal(outgoing.textContent, 'Rascunho preservado');
  assert.equal(outgoing.inert, true); assert.equal(outgoing['aria-hidden'], 'true');
  assert.equal(c.nodes.get('previous').style.visibility, 'hidden');
  const moving = c.animations.find(item => item.element === outgoing);
  assert.match(moving.frames[0].transform, /translate\(0px, -50%\)/);
  const offset = parseFloat(c.anchorStyle()['--ficha-side-offset']);
  assert.equal(moving.frames.at(-1).transform, `translate(${-offset}px, -50%) scale(0.7)`);
  await c.finish(); assert.equal(c.ghosts.length, 0);
  assert.equal(c.nodes.get('previous').style.visibility, ''); c.unmount();
});

for (const kind of ['criar', 'fluxo']) {
  test(`${kind}: automatic fit keeps all three complete sheets visible after a viewport resize`, () => {
    const c = editor(kind);
    for (const [width, height] of [[1256, 726], [700, 600], [350, 440], [1920, 1080]]) {
      c.resize(width, height);
      const style = c.anchorStyle(); const scale = style.zoom;
      const paperWidth = parseFloat(style.width);
      const sideScale = style['--ficha-side-scale'];
      const offset = parseFloat(style['--ficha-side-offset']);
      const outerEdge = (offset + paperWidth * sideScale / 2) * scale;
      assert.ok(outerEdge <= width / 2, 'both full side sheets must stay inside the viewport');
      const gap = offset - paperWidth * (1 + sideScale) / 2;
      assert.ok(gap > 0 && gap * scale < 30, 'side previews must be close without covering the central sheet');
      assert.equal(parseFloat(c.boxStyle().width), outerEdge * 2, 'the scrollable sizing box must contain the entire carousel');
      assert.ok(parseFloat(c.boxStyle().height) <= (height - 16) * .98 + .01);
      if (width >= 350) assert.ok(width / 2 - outerEdge >= 72, 'navigation buttons must stay outside the sheet content');
    }
    c.zoom100();
    assert.equal(c.anchorStyle().zoom, 1, '100% A4 remains available independently of automatic fit');
    assert.ok(parseFloat(c.boxStyle().width) > 794, 'manual zoom retains a scrollable box for all three sheets');
    c.unmount();
  });

  test(`${kind}: fit includes taller adjacent pages and preserves the size of a single sheet`, () => {
    const tall = editor(kind, 3, false, false, { sideHeight: 3000 });
    const scale = tall.anchorStyle().zoom;
    assert.equal(parseFloat(tall.boxStyle().height), 3000 * .7 * scale);
    assert.ok(parseFloat(tall.boxStyle().height) <= (700 - 16) * .98 + .01);
    const single = editor(kind, 1);
    assert.equal(parseFloat(single.boxStyle().width), 794 * single.anchorStyle().zoom);
    assert.ok(single.anchorStyle().zoom > scale, 'one sheet should not reserve space for side previews');
    tall.unmount(); single.unmount();
  });
}

test('creator navigation and all side previews stay in the active reference despite other library groups', async () => {
  const c = editor('criar', 5, false, true);
  assert.equal(c.counter(), 'Ficha 01 de 03');
  assert.deepEqual(c.previews(), { previous: 'ficha-4', current: 'ficha-0', next: 'ficha-2' });
  c.click(1); assert.equal(c.selected, 2);
  assert.equal(c.counter(), 'Ficha 02 de 03');
  assert.deepEqual(c.previews(), { previous: 'ficha-0', current: 'ficha-2', next: 'ficha-4' });
  await c.finish(); c.key(1); assert.equal(c.selected, 4);
  await c.finish(); c.side(1); assert.equal(c.selected, 0);
  await c.finish(); c.click(-1); assert.equal(c.selected, 4);
  await c.finish(); c.unmount();
});

test('a group draft replaces saved data in the adjacent preview and survives circular navigation', async () => {
  const c = editor('criar', 5, false, true);
  c.edit(); c.click(1); assert.equal(c.selected, 2);
  assert.equal(c.nodes.get('previous').textContent, 'Rascunho preservado');
  const outgoing = c.ghosts.find(copy => copy.key === 'current');
  assert.equal(outgoing.textContent, 'Rascunho preservado');
  await c.finish(); c.click(-1); assert.equal(c.selected, 0);
  assert.equal(c.selections.at(-1).observations, 'Rascunho preservado');
  assert.equal(c.nodes.get('current').textContent, 'Rascunho preservado');
  assert.equal(c.counter(), 'Ficha 01 de 03');
  await c.finish(); c.unmount();
});

test('saving a reference locks every navigation route until the group save completes', async () => {
  let finishSave;
  const c = editor('criar', 5, false, true, {}, {
    mode: 'create', onGoToLibrary() {},
    onSaveFicha: () => new Promise(resolve => { finishSave = resolve; }),
  });
  const saving = c.press('save-ficha-btn');
  for (const label of ['Nova Ficha', 'Outra Combinação', 'delete-ficha-btn', 'save-ficha-btn', 'Voltar à biblioteca']) {
    assert.equal(c.button(label).props.disabled, true, `${label} must be unavailable during the request`);
  }
  c.click(1); c.key(1); c.side(1);
  assert.equal(c.selected, 0);
  assert.equal(c.counter(), 'Ficha 01 de 03');
  finishSave(); await saving;
  assert.equal(c.button('save-ficha-btn').props.disabled, false);
  assert.equal(c.toasts.at(-1), 'Referência REF-0 criada na biblioteca com 3 fichas!');
  c.click(1); assert.equal(c.selected, 2);
  await c.finish(); c.unmount();
});

test('the editor reports a pending folder copy as partial success instead of claiming both destinations saved', async () => {
  const shown = [];
  const c = editor('criar', 2, false, false, {}, {
    onSaveFicha: async () => ({ message: 'Biblioteca salva. Cópia na pasta pendente.', type: 'info' }),
    onShowToast: (message, type) => shown.push({ message, type }),
  });
  await c.press('save-ficha-btn');
  assert.deepEqual(shown, [{ message: 'Biblioteca salva. Cópia na pasta pendente.', type: 'info' }]);
  assert.equal(c.button('save-ficha-btn').props.disabled, false);
  c.unmount();
});

test('delete confirmation keeps its current ficha and exposes the actual server failure', async () => {
  let failDelete; const deletedIds = [];
  const c = editor('criar', 3, false, false, {}, {
    onDeleteFicha: id => { deletedIds.push(id); return new Promise((resolve, reject) => { failDelete = reject; }); },
  });
  await c.press('delete-ficha-btn');
  c.key(1); c.side(1); assert.equal(c.selected, 0, 'confirmation stays attached to the ficha named in the modal');
  const deleting = c.press('confirm-delete-ficha-btn');
  assert.equal(c.button('save-ficha-btn').props.disabled, true);
  assert.equal(c.button('Nova Ficha').props.disabled, true);
  assert.equal(c.button('confirm-delete-ficha-btn').props.disabled, true);
  c.click(1); c.key(1); c.side(1); assert.equal(c.selected, 0);
  failDelete(new Error('Não foi possível excluir esta ficha da referência.')); await deleting;
  assert.deepEqual(deletedIds, ['ficha-0']);
  assert.equal(c.toasts.at(-1), 'Não foi possível excluir esta ficha da referência.');
  assert.equal(c.button('confirm-delete-ficha-btn').props.disabled, false);
  await c.press('Cancelar'); c.click(1); assert.equal(c.selected, 1);
  await c.finish(); c.unmount();
});

test('reference validation errors remain visible and unlock the editor for correction', async () => {
  const shown = [];
  const c = editor('criar', 1, false, false, {}, {
    onSaveFicha: async () => { throw new Error('Já existe uma referência com este código.'); },
    onShowToast: (message, type) => shown.push({ message, type }),
  });
  await c.press('save-ficha-btn');
  assert.equal(c.toasts.at(-1), 'Já existe uma referência com este código.');
  assert.deepEqual(shown, [{ message: 'Já existe uma referência com este código.', type: 'error' }]);
  assert.equal(c.button('save-ficha-btn').props.disabled, false);
  assert.equal(c.button('Nova Ficha').props.disabled, false);
  assert.equal(c.counter(), 'Ficha 01 de 01');
  c.unmount();
});

test('the real Fluxo carousel keeps one reference and its unsaved edits across garment, photo and materials pages', async () => {
  const c = editor('fluxo-view'); await c.settle();
  const first = c.workspace(); assert.equal(first.project.fields.reference, 'REF-0');
  assert.equal(first.tab, 'ficha'); assert.equal(first.count, 4, 'six photos make two pages, regardless of the three saved references');
  c.form().onChange({ ...first.project, fields: { ...first.project.fields, description: 'Rascunho preservado' } }); await c.settle();
  let previousId = c.workspace().activeId;
  for (const [tab, photoPage, index] of [['fotos', 0, 1], ['fotos', 1, 2], ['complementos', 0, 3], ['ficha', 0, 0]]) {
    c.workspace().onNext(); await c.settle();
    const current = c.workspace();
    assert.equal(current.project.fields.reference, 'REF-0'); assert.equal(current.project.fields.description, 'Rascunho preservado');
    assert.equal(current.tab, tab); assert.equal(current.photoPage, photoPage); assert.equal(current.index, index);
    assert.notEqual(current.activeId, previousId, 'page changes have distinct identities for animation'); previousId = current.activeId;
    assert.equal(current.previous.project, current.project); assert.equal(current.next.project, current.project);
    assert.equal(c.form().tab, tab); assert.equal(c.form().photoPage, photoPage);
    assert.equal(c.confirmation(), undefined, 'page navigation must not discard or replace the reference');
  }
  assert.equal(c.requests.filter(path => path.includes('/api/fluxo-fichas?id=')).length, 0);
  assert.ok(c.pageSelector(), 'photos are pages of the reference rather than a separate tab');
  c.unmount();
});

test('adding photos opens their carousel page and deleting the last photos returns to the remaining photo page', async () => {
  const c = editor('fluxo-view'); await c.settle();
  c.workspace().onNext(); await c.settle();
  for (let i = 0; i < 3; i++) { c.addPhoto(); await c.settle(); }
  let current = c.workspace();
  assert.equal(current.project.photos.length, 9); assert.equal(current.tab, 'fotos'); assert.equal(current.photoPage, 2);
  assert.equal(current.count, 5); assert.equal(current.project.fields.reference, 'REF-0');
  c.form().onChange({ ...current.project, photos: current.project.photos.slice(0, 4) }); await c.settle();
  current = c.workspace(); assert.equal(current.photoPage, 0); assert.equal(current.tab, 'fotos'); assert.equal(current.count, 3);
  c.form().onChange({ ...current.project, photos: [] }); await c.settle();
  assert.equal(c.workspace().tab, 'fotos'); assert.equal(c.workspace().photoPage, 0); assert.equal(c.workspace().project.photos.length, 0);
  assert.equal(c.confirmation(), undefined);
  c.unmount();
});
