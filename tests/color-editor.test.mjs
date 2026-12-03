import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { jsPDF } from 'jspdf';
import { DatabaseSync } from 'node:sqlite';
import { moduleLoader, elements } from './fluxo-test-helpers.mjs';

const load = moduleLoader();
const { normalizePaletteItem } = load('../ui/src/utils/colorUtils.ts');
const legacy = ['Gelo Seco', '14-4112', '#C7D5E5', 'none', 'nota existente'];
const values = { linha1: '  Algodão / 123 – azul  ', linha2: 'Linha "especial" <livre>', fio: '40/2 🧵', c: '  C / 007 – livre  ' };
const plain = value => JSON.parse(JSON.stringify(value));

test('desktop column choices scale the whole sample in the same proportion as the 12-column layout', () => {
  const { getStandardSwatchGrid } = load('../ui/src/components/CartelasView.tsx');
  for (const [width, height] of [[1640, 780], [1400, 690]]) {
    const standard = getStandardSwatchGrid(width, height, '12cols');
    assert.equal(standard.cols, 12);
    assert.equal(standard.cardWidth, (width - 11 * standard.gap) / 12);
    assert.equal(standard.cardHeight, (height - 4 * standard.gap) / 5);
    const ratio = standard.cardWidth / standard.cardHeight;
    for (const cols of [14, 10, 8]) {
      const layout = getStandardSwatchGrid(width, height, `${cols}cols`);
      assert.equal(layout.cols, cols);
      assert.equal(layout.cardWidth, (width - (cols - 1) * layout.gap) / cols);
      assert.ok(Math.abs(layout.cardWidth / layout.cardHeight - ratio) < 1e-10,
        `${cols} columns retain the swatch and information proportions`);
      assert.equal(layout.baseCardWidth, standard.cardWidth);
      assert.equal(layout.baseCardHeight, standard.cardHeight);
      assert.ok(Math.abs(layout.cardHeight - standard.cardHeight * layout.scale) < 1e-10);
    }
  }
});

test('palette PDF exports use one common card size across all one-page palettes', async () => {
  const exports = [];
  function trackedPdf(options) {
    const pdf = new jsPDF(options);
    const pages = [[]];
    const addPage = pdf.addPage;
    const rect = pdf.rect;
    pdf.addPage = (...args) => {
      pages.push([]);
      return addPage(...args);
    };
    pdf.rect = (x, y, width, height, style) => {
      if (style === 'F' && height > width) pages.at(-1).push([x, y, width, height]);
      return rect(x, y, width, height, style);
    };
    exports.push(pages);
    return pdf;
  }
  const loadPdf = moduleLoader({ jspdf: { jsPDF: trackedPdf } });
  const { createPalettePdf, createPaletteCollectionPdf } = loadPdf('../ui/src/utils/palettePdf.ts');
  const profile = ['cores-digitais', 'Cores Digitais', {}];
  const palette = size => ({ id: String(size), title: `Cartela ${size}`, items: Array.from({ length: size }, () => legacy) });
  const small = palette(17);
  const large = palette(56);
  const oversize = palette(85);

  await createPaletteCollectionPdf([small, large], ...profile);
  await createPalettePdf(small, ...profile, [small, large]);
  await createPaletteCollectionPdf([small, oversize], ...profile);
  await createPalettePdf(small, ...profile, [small, oversize]);

  for (const [batch, individual, largestCount] of [[exports[0], exports[1], 56], [exports[2], exports[3], 85]]) {
    assert.deepEqual(batch.map(cards => cards.length), [17, largestCount]);
    assert.deepEqual(individual, [batch[0]]);
    const [, , width, height] = batch[0][0];
    for (const [x, y, cardWidth, cardHeight] of batch.flat()) {
      assert.equal(cardWidth, width);
      assert.equal(cardHeight, height);
      assert.ok(x >= 11.99 && x + width <= 285.01 && y >= 48 && y + height <= 182.01);
    }
  }
});

test('mobile colors default to four columns and preserve other layouts, search and color details', () => {
  const state = []; let cursor = 0;
  const react = { ...React,
    useState(initial) { const i = cursor++; if (!(i in state)) state[i] = initial; return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }]; },
    useRef: value => ({ current: value }), useEffect() {}, useMemo: fn => fn(),
  };
  const { CartelasView } = moduleLoader({ react })('../ui/src/components/CartelasView.tsx');
  const opened = [];
  const palette = { id: 'summer', title: 'Cartela Verão', season: 'summer', seasonLabel: 'Verão', items: [legacy, ['Royal', '19-4045', '#006fa2', 'none', '']] };
  const noop = () => {};
  const props = { palettes: [palette], selectedPaletteId: palette.id, onSelectPalette: noop, printerOverrides: {}, activePrinterName: 'Cores Digitais', isAdminUnlocked: false,
    onRequestAdminUnlock: noop, onOpenNewPaletteModal: noop, onOpenEditColorModal: data => opened.push(data), onAddColorToPalette: noop, onDeleteColorFromPalette: noop, onShowToast: noop };
  const render = () => { cursor = 0; return elements(CartelasView(props)); };
  let nodes = render();
  assert.equal(nodes.find(node => node.props['data-mobile-layout']).props['data-mobile-layout'], 'grid4');
  assert.equal(nodes.find(node => node.type === 'button' && JSON.stringify(node.props.children).includes('4 colunas')).props['aria-pressed'], true);
  const choose = (label, layout) => {
    const button = nodes.find(node => node.type === 'button' && JSON.stringify(node.props.children).includes(label));
    assert.ok(button, `${label} is available`); button.props.onClick(); nodes = render();
    assert.equal(nodes.find(node => node.props['data-mobile-layout']).props['data-mobile-layout'], layout);
    assert.equal(nodes.find(node => node.type === 'button' && JSON.stringify(node.props.children).includes(label)).props['aria-pressed'], true);
  };
  choose('4 colunas', 'grid4'); choose('3 colunas', 'grid3');
  nodes.find(node => node.props['aria-label'] === 'Buscar cor, Pantone ou HEX').props.onChange({ target: { value: 'Royal' } }); nodes = render();
  assert.equal(nodes.filter(node => node.props.className?.split(' ').includes('palette-color-card')).length, 1);
  choose('Lista', 'list'); choose('2 colunas', 'grid'); choose('3 colunas', 'grid3'); choose('4 colunas', 'grid4');
  nodes.find(node => node.props['aria-label'] === 'Visualizar Edição de Cor de Royal').props.onClick({ stopPropagation() {} });
  assert.equal(opened[0].name, 'Royal'); assert.equal(opened[0].reference, '19-4045'); assert.equal(opened[0].hex, '#006FA2');
  assert.equal(palette.items.length, 2);
});

test('legacy colors open with empty production fields and normalization preserves saved free text', () => {
  for (const item of [legacy, { name: 'Antiga', reference: 'A', hex: '#123456' }, null]) {
    const sample = normalizePaletteItem(item);
    for (const field of Object.keys(values)) assert.equal(sample[field], '');
  }
  const sample = normalizePaletteItem({ ...normalizePaletteItem(legacy), ...values });
  assert.equal(sample.linha1, values.linha1);
  assert.equal(sample.linha2, values.linha2);
  assert.equal(sample.fio, values.fio);
  assert.equal(sample.notes, 'nota existente');
  const renamed = normalizePaletteItem({ ...sample, name: 'Novo nome', reference: 'NOVA' });
  for (const field of Object.keys(values)) assert.equal(renamed[field], values[field]);
});

function modalHarness() {
  const state = []; const effects = []; let cursor = 0;
  const hooks = {
    ...React,
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
    },
    useEffect(effect, deps) {
      const index = cursor++;
      if (!state[index] || deps.some((value, i) => value !== state[index][i])) {
        state[index] = deps; effects.push(effect);
      }
    },
  };
  const { EditColorModal } = moduleLoader({ react: hooks })('../ui/src/components/EditColorModal.tsx');
  return props => {
    cursor = 0; let tree = EditColorModal(props);
    if (effects.length) {
      effects.splice(0).forEach(effect => effect());
      cursor = 0; tree = EditColorModal(props);
    }
    return elements(tree);
  };
}

test('the modal saves optional free text, reopens it, isolates colors, and cancels without saving', () => {
  const render = modalHarness(); const saves = []; let closed = 0;
  let props = { isOpen: true, canEdit: true, onRequestEdit() {}, initialData: normalizePaletteItem(legacy), onSave: data => saves.push(plain(data)), onClose: () => closed++ };
  let nodes = render(props);
  nodes.find(node => node.props.id === 'enable-color-edit-btn').props.onClick();
  nodes = render(props);
  for (const field of Object.keys(values)) {
    const input = nodes.find(node => node.props.id === `edit-color-${field}-input`);
    assert.ok(input, `${field} input is available`);
    assert.equal(input.props.type, 'text');
    assert.ok(!input.props.required);
    assert.equal(input.props.value, '');
    input.props.onChange({ target: { value: values[field] } });
  }
  nodes = render(props);
  nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.equal(saves.length, 1); assert.equal(closed, 1);
  for (const field of Object.keys(values)) assert.equal(saves[0][field], values[field]);
  assert.equal(saves[0].hex, '#C7D5E5');
  props = { ...props, initialData: { ...props.initialData, ...saves[0] } };
  nodes = render(props);
  for (const field of Object.keys(values)) assert.equal(nodes.find(node => node.props.id === `edit-color-${field}-input`).props.value, values[field]);
  props = { ...props, initialData: normalizePaletteItem(['Outra', 'B', '#123456', 'none', '']) };
  nodes = render(props);
  nodes.find(node => node.props.id === 'enable-color-edit-btn').props.onClick();
  nodes = render(props);
  for (const field of Object.keys(values)) assert.equal(nodes.find(node => node.props.id === `edit-color-${field}-input`).props.value, '');
  nodes.find(node => node.props.id === 'cancel-edit-color-btn').props.onClick();
  assert.equal(saves.length, 1); assert.equal(closed, 2);
  nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  for (const field of Object.keys(values)) assert.equal(saves[1][field], '');
});

test('color details open read-only, require authorization to edit, and reject saving after relocking', () => {
  const render = modalHarness(); const saves = []; let requests = 0;
  let props = { isOpen: true, canEdit: false, onRequestEdit: () => requests++, initialData: { ...normalizePaletteItem(legacy), ...values }, onSave: data => saves.push(data), onClose() {} };
  let nodes = render(props);
  const productionFields = () => nodes.find(node => node.type === 'fieldset');
  assert.equal(productionFields().props.disabled, true);
  assert.equal(nodes.find(node => node.props.id === 'edit-color-c-input').props.value, '  C / 007 – livre  ');
  assert.ok(!nodes.find(node => node.props.id === 'save-color-btn'));
  nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.equal(saves.length, 0);
  nodes.find(node => node.props.id === 'enable-color-edit-btn').props.onClick();
  nodes = render(props);
  assert.equal(requests, 1);
  assert.equal(productionFields().props.disabled, true);
  props = { ...props, canEdit: true }; nodes = render(props);
  assert.equal(productionFields().props.disabled, false);
  nodes.find(node => node.props.id === 'edit-color-c-input').props.onChange({ target: { value: 'alterada' } });
  nodes = render(props);
  props = { ...props, canEdit: false }; nodes = render(props);
  assert.equal(productionFields().props.disabled, true);
  nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.equal(saves.length, 0);
});

test('catalog storage and JSON backup retain independent fields after other attributes change', async () => {
  const database = new DatabaseSync(':memory:');
  database.exec('CREATE TABLE shared_site_state (key TEXT PRIMARY KEY, payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)');
  const db = { prepare(sql) {
    const statement = database.prepare(sql); let params = [];
    return { bind(...args) { params = args; return this; }, async first() { return statement.get(...params) || null; }, async run() { statement.run(...params); return { success: true }; } };
  } };
  const auth = load('../app/server/edit-session.ts');
  const secret = 'test-color-editor-only';
  const route = moduleLoader({
    '@/app/server/edit-session': auth,
    '@/app/server/runtime-env': { getAlphaCartelasRuntimeEnv: () => ({ EDIT_SESSION_SECRET: secret }) },
    '@/app/server/shared-storage': { getSharedStorage: () => ({ db }), sharedJson: (body, status = 200) => Response.json(body, { status }) },
  })('../app/api/site-state/route.ts');
  const token = await auth.createEditSessionToken(secret);
  const state = {
    palettes: [{ id: 'palette', items: [normalizePaletteItem({ ...normalizePaletteItem(legacy), ...values }), normalizePaletteItem(['Outra', 'B', '#123456', 'none', ''])] }],
    printerProfiles: [{ id: 'cores-digitais', name: 'Cores Digitais', overrides: {} }],
  };
  const save = async () => {
    const response = await route.POST(new Request('https://alpha.test/api/site-state', { method: 'POST', headers: {
      'content-type': 'application/json', origin: 'https://alpha.test', cookie: `alpha_cartelas_edit_session=${token}`,
    }, body: JSON.stringify({ state }) }));
    assert.equal(response.status, 200);
    return (await (await route.GET()).json()).state;
  };
  await save();
  state.palettes[0].items[0] = normalizePaletteItem({ ...state.palettes[0].items[0], name: 'Renomeada' });
  const reopened = await save();
  const backup = JSON.parse(database.prepare("SELECT payload_json FROM shared_site_state WHERE key='catalog'").get().payload_json);
  for (const catalog of [reopened, backup]) {
    for (const field of Object.keys(values)) {
      assert.equal(catalog.palettes[0].items[0][field], values[field]);
      assert.equal(catalog.palettes[0].items[1][field], '');
    }
    assert.equal(catalog.palettes[0].items[0].name, 'Renomeada');
    assert.equal(catalog.palettes[0].items[0].notes, 'nota existente');
  }
  database.close();
});
