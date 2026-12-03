import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const require = createRequire(import.meta.url);
const modules = new Map();
function load(relative, globals = {}) {
  const url = new URL(relative, import.meta.url);
  if (modules.has(url.href)) return modules.get(url.href);
  const exports = {};
  const source = readFileSync(url, 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } }).outputText, { exports, structuredClone, File, Blob, ...globals, require: name => {
    if (name.startsWith('.')) return load(new URL(name + '.ts', url).pathname);
    return require(name);
  } });
  modules.set(url.href, exports);
  return exports;
}
const model = load('../ui/src/utils/industrialFicha.ts');
const { IndustrialFichaSheet } = load('../ui/src/components/IndustrialFichaSheet.tsx');
function props(project = model.createIndustrialProject(), page = '2') {
  return { project, page, busy: false, onEdit() {}, onImportImage() {},
    onImportRapport() {}, onCaptureImage() {}, onClearImage() {}, onChoosePage() {}, onDropImage() {} };
}
function elements(node, output = []) {
  if (Array.isArray(node)) { node.forEach(child => elements(child, output)); return output; }
  if (!node || typeof node !== 'object') return output;
  if (typeof node.type === 'function') return elements(node.type(node.props), output);
  output.push(node); elements(node.props?.children, output); return output;
}

test('the sheet exposes every editable field and production choice directly on the page', () => {
  const p = props();
  const html = renderToStaticMarkup(React.createElement(IndustrialFichaSheet, p));
  for (const name of ['client_code', 'development_no', 'reference', 'description', 'colors', 'observations', 'designer']) {
    assert.match(html, new RegExp(`name="${name}"`));
  }
  assert.equal((html.match(/role="radiogroup"/g) || []).length, 3);
  assert.equal((html.match(/type="radio"/g) || []).length, 6);
  assert.equal((html.match(/type="checkbox"/g) || []).length, 18);
  assert.doesNotMatch(html, /<select|<canvas/);
  assert.match(html, /DIGITE A REFERÊNCIA/);
  assert.match(html, /CAPTURAR ENCAIXE ATUAL/);
});

test('typing and selecting on the sheet update the actual fields, including custom fabric', () => {
  const changes = [];
  const p = { ...props(), onEdit: (...change) => changes.push(change) };
  const nodes = elements(IndustrialFichaSheet(p));
  nodes.find(n => n.type === 'input' && n.props.name === 'reference').props.onChange({ target: { value: '50.321' } });
  nodes.find(n => n.type === 'input' && n.props.type === 'checkbox' && n.props.value === 'DIGITAL').props.onChange();
  nodes.find(n => n.type === 'input' && n.props.name === 'fabric_custom').props.onChange({ target: { value: 'TRICOLINE' } });
  assert.deepEqual(changes, [['reference', '50.321'], ['technique', 'DIGITAL'], ['fabric', 'OUTROS'], ['fabric_custom', 'TRICOLINE']]);
});

test('custom choices reopen checked without selecting another option in their group', () => {
  let project = model.createIndustrialProject();
  project = model.updateIndustrialField(project, 'numeric', '2', 'fabric', 'TRICOLINE');
  project = model.updateIndustrialField(project, 'numeric', '2', 'delivery', 'AMOSTRA');
  const nodes = elements(IndustrialFichaSheet(props(project)));
  for (const field of ['fabric', 'delivery']) {
    const radios = nodes.filter(n => n.type === 'input' && n.props.type === 'checkbox' && n.props.name.endsWith('-' + field));
    assert.equal(radios.filter(n => n.props.checked).length, 1);
    assert.equal(radios.find(n => n.props.checked).props.value, '__custom__');
  }
  assert.equal(nodes.find(n => n.type === 'input' && n.props.name === 'fabric_custom').props.value, 'TRICOLINE');
});

test('a preset and its typed complement survive changing pages and saving/reopening', () => {
  let project = model.createIndustrialProject();
  const view = () => elements(IndustrialFichaSheet({ ...props(project), onEdit: (field, value) => {
    project = model.updateIndustrialField(project, 'numeric', '2', field, value);
  } }));
  for (const [field, preset, complement] of [['fabric', 'SILKY', 'COM ELASTANO'], ['delivery', 'CAD', 'APROVAR CORES'], ['technique', 'DIGITAL', 'BASE BRANCA']]) {
    view().find(n => n.type === 'input' && n.props.type === 'checkbox' && n.props.value === preset).props.onChange();
    view().find(n => n.type === 'input' && n.props.name === `${field}_custom`).props.onChange({ target: { value: complement } });
    project = model.parseIndustrialProject(JSON.parse(JSON.stringify(project)));
    const nodes = elements(IndustrialFichaSheet(props(project, '8')));
    const radios = nodes.filter(n => n.type === 'input' && n.props.type === 'checkbox' && n.props.name.endsWith('-' + field));
    assert.deepEqual(radios.filter(n => n.props.checked).map(n => n.props.value), [preset]);
    assert.equal(nodes.find(n => n.type === 'input' && n.props.name === `${field}_custom`).props.value, complement);
    assert.equal(project.groups.letter.fields_by_page.M[`${field}_custom`], '');
  }
  view().find(n => n.props.name === 'fabric_custom').props.onChange({ target: { value: '' } });
  assert.equal(project.groups.numeric.fields_by_page['2'].fabric, 'SILKY');
  assert.equal(view().find(n => n.props.name === 'fabric_custom').props.value, '');
});

test('multiple production options can be checked, reopened and individually unchecked without losing complements', () => {
  let project = model.createIndustrialProject();
  const view = (page = '2') => elements(IndustrialFichaSheet({ ...props(project, page), onEdit: (field, value) => {
    project = model.updateIndustrialField(project, 'numeric', page, field, value);
  } }));
  const option = (field, value, page = '2') => view(page).find(n => n.type === 'input' && n.props.name.endsWith('-' + field) && n.props.value === value);
  for (const [field, first, second, complement] of [['fabric', 'GALLES', 'SILKY', 'COM ELASTANO'], ['delivery', 'CAD', 'STRIKE OFF', 'APROVAR CORES'], ['technique', 'DIGITAL', 'SILK SCREEN', 'BASE BRANCA']]) {
    option(field, first).props.onChange();
    option(field, second).props.onChange();
    option(field, '__custom__').props.onChange();
    view().find(n => n.props.name === `${field}_custom`).props.onChange({ target: { value: complement } });
    project = model.parseIndustrialProject(JSON.parse(JSON.stringify(project)));
    for (const value of [first, second, '__custom__']) {
      assert.equal(option(field, value, '8').props.type, 'checkbox');
      assert.equal(option(field, value, '8').props.checked, true, `${field}: ${value} was lost`);
    }
    option(field, first).props.onChange();
    assert.equal(option(field, first).props.checked, false);
    assert.equal(option(field, second).props.checked, true);
    option(field, '__custom__').props.onChange();
    assert.equal(option(field, '__custom__').props.checked, false);
    assert.equal(view().find(n => n.props.name === `${field}_custom`).props.value, complement);
    assert.equal(option(field, second).props.checked, true);
  }
  const finishing = view().filter(n => n.props.type === 'radio' && n.props.name.endsWith('-finishing'));
  finishing.find(n => n.props.value === 'SIM').props.onChange();
  const refreshed = view().filter(n => n.props.name?.endsWith('-finishing') && n.props.checked);
  assert.deepEqual(refreshed.map(n => n.props.value), ['SIM']);
});

test('legacy custom text is retained when choosing a preset, and complements persist across radio changes', () => {
  let project = model.updateIndustrialField(model.createIndustrialProject(), 'numeric', '2', 'fabric', 'TRICOLINE');
  const view = () => elements(IndustrialFichaSheet({ ...props(project), onEdit: (field, value) => {
    project = model.updateIndustrialField(project, 'numeric', '2', field, value);
  } }));
  for (const option of ['SILKY', '__custom__', 'GRACE']) view().find(n => n.props.value === option && n.props.name.endsWith('-fabric')).props.onChange();
  let nodes = elements(IndustrialFichaSheet(props(project)));
  assert.equal(nodes.find(n => n.props.name === 'fabric_custom').props.value, 'TRICOLINE');
  assert.equal(nodes.find(n => n.props.value === 'GRACE').props.checked, true);
  project = model.updateIndustrialField(project, 'numeric', '2', 'fabric', 'TRICOLINE');
  view().find(n => n.props.name === 'fabric_custom').props.onChange({ target: { value: '' } });
  nodes = elements(IndustrialFichaSheet(props(project)));
  assert.equal(nodes.find(n => n.props.name === 'fabric_custom').props.value, '');
  assert.equal(nodes.find(n => n.props.value === '__custom__' && n.props.name.endsWith('-fabric')).props.checked, true);
});

test('PDF rendering marks every selected production choice and includes its complement', async () => {
  const written = [];
  const marked = []; let shape;
  const context = new Proxy({
    beginPath() { shape = null; }, roundRect() { shape = 'box'; }, arc() { shape = 'circle'; },
    fill() { if (context.fillStyle === '#ff7a2f') marked.push(shape); },
    measureText: value => ({ width: value.length * 6 }), fillText: value => written.push(value),
    getImageData: () => ({ data: new Uint8ClampedArray([255, 255, 255, 255]) }),
  }, { get: (target, key) => key in target ? target[key] : () => {} });
  const loader = moduleLoader({}, {
    Image: class { width = 1; height = 1; set src(value) { this.onload(); } },
    document: { createElement: () => ({ getContext: () => context }) },
  });
  const { renderIndustrialPage } = loader('../ui/src/utils/industrialFichaRender.ts');
  const project = model.createIndustrialProject();
  Object.assign(project.groups.numeric.fields_by_page['2'], { fabric: 'GALLES | SILKY', fabric_custom: 'COM ELASTANO', delivery: 'CAD | STRIKE OFF', delivery_custom: 'APROVAR CORES', technique: 'DIGITAL | SILK SCREEN', technique_custom: 'BASE BRANCA' });
  await renderIndustrialPage(project, 'numeric', '2');
  for (const value of ['COM ELASTANO', 'APROVAR CORES', 'BASE BRANCA']) assert.ok(written.includes(value), `PDF omitted ${value}`);
  assert.equal(marked.filter(shape => shape === 'box').length, 6);
  assert.equal(marked.filter(shape => shape === 'circle').length, 1);
});

test('the summary offers the original sizes and a separate rapport import', () => {
  const actions = [];
  const p = { ...props(undefined, 'todos'), onChoosePage: key => actions.push(key), onImportRapport: () => actions.push('import-rapport') };
  const nodes = elements(IndustrialFichaSheet(p));
  nodes.find(n => n.type === 'button' && n.props['aria-label'] === 'Editar tamanho 10').props.onClick();
  nodes.find(n => n.type === 'button' && n.props.children === 'IMPORTAR RAPPORT').props.onClick();
  assert.deepEqual(actions, ['10', 'import-rapport']);
});

test('screen capture stops every sharing track after taking a still image', async () => {
  let stopped = 0;
  const calls = [];
  const video = { muted: false, srcObject: null, videoWidth: 640, videoHeight: 480, async play() {}, pause() {} };
  const canvas = { getContext: () => ({ drawImage: (...args) => calls.push(args) }), toBlob: callback => callback(new Blob(['png'], { type: 'image/png' })) };
  const capture = load('../ui/src/utils/captureIndustrialImage.ts', {
    navigator: { mediaDevices: { getDisplayMedia: async options => { calls.push(options); return { getTracks: () => [{ stop: () => stopped++ }, { stop: () => stopped++ }] }; } } },
    document: { createElement: tag => tag === 'video' ? video : canvas },
  });
  const file = await capture.captureIndustrialImage();
  assert.equal(file.type, 'image/png');
  assert.equal(canvas.width, 640); assert.equal(canvas.height, 480);
  assert.equal(stopped, 2); assert.equal(video.srcObject, null);
  assert.equal(calls[0].audio, false); assert.ok(calls[0].video);
});
