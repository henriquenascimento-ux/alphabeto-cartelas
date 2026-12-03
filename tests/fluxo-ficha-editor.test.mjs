import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleLoader, elements } from './fluxo-test-helpers.mjs';

const load = moduleLoader();
const model = load('../ui/src/utils/fluxoFicha.ts');
const { FluxoFichaSheet } = load('../ui/src/components/FluxoFichaSheet.tsx');
const { FluxoFichaWorkspace } = load('../ui/src/components/FluxoFichaWorkspace.tsx');
const { fluxoPreviewFit, fluxoFichaPageNavigation } = load('../ui/src/utils/fluxoFichaPreview.ts');
const { applyFluxoCatalogColor } = load('../ui/src/utils/fluxoFichaChoices.ts');
const { FichaColorPickerModal } = load('../ui/src/components/FichaColorPickerModal.tsx');
const props = (project = model.createFluxoFicha(), tab = 'ficha') => ({
  project, tab, photoPage: 0, busy: false, onChange() {}, onRequestImage() {}, onRemoveImage() {},
});

test('all model fields can be edited on the sheet, including the related reference', () => {
  const p = props(); const html = renderToStaticMarkup(React.createElement(FluxoFichaSheet, p));
  for (const field of Object.keys(p.project.fields).filter(key => !['theme', 'backgroundColor1', 'backgroundColor2', 'category'].includes(key))) {
    assert.match(html, new RegExp(`name="${field}"`));
  }
  const changes = []; const nodes = elements(FluxoFichaSheet({ ...p, onChange: next => changes.push(next) }));
  nodes.find(node => node.props?.name === 'reference').props.onChange({ target: { value: '5C-66008A' } });
  assert.equal(changes[0].fields.reference, '5C-66008A');
  nodes.find(node => node.props?.['aria-label'] === 'Importar desenho da frente').props.onClick();
});

test('removing a color component preserves the corresponding values of the remaining components', () => {
  const p = model.createFluxoFicha(); p.colorParts = ['Camisola', 'Debrum', 'Manga'];
  p.colors = [{ color: 'Cores', quantity: '100%', values: ['Rosa', 'Tomate', 'Branco'] }];
  const next = model.removeFluxoColorPart(p, 1);
  assert.deepEqual([...next.colorParts], ['Camisola', 'Manga']);
  assert.deepEqual([...next.colors[0].values], ['Rosa', 'Branco']);
});

test('photo captions, classifications and per-size measurements update the project itself', () => {
  const project = model.createFluxoFicha(); project.photos = [{ src: null, caption: '' }];
  project.measurements = [{ point: 'Comprimento', tolerance: '', values: {} }];
  const changes = []; const p = { ...props(project, 'fotos'), onChange: next => changes.push(next) };
  let nodes = elements(FluxoFichaSheet(p));
  nodes.find(node => node.props?.['aria-label'] === 'Legenda da foto 1').props.onChange({ target: { value: 'Bordado espelhado' } });
  assert.equal(changes.at(-1).photos[0].caption, 'Bordado espelhado');
  nodes.find(node => node.props?.name === 'theme').props.onChange({ target: { value: 'Pônei' } });
  assert.equal(changes.at(-1).fields.theme, 'Pônei');
  nodes = elements(FluxoFichaSheet({ ...p, tab: 'complementos' }));
  nodes.find(node => node.props?.['aria-label'] === 'Medida 1 tamanho 4').props.onChange({ target: { value: '46' } });
  assert.equal(changes.at(-1).measurements[0].values['4'], '46');
});

test('the left-hand form keeps every garment field and edits the same project', () => {
  const p = props(); const changes = [];
  const formProps = { ...p, presentation: 'form', onChange: next => changes.push(next) };
  const html = renderToStaticMarkup(React.createElement(FluxoFichaSheet, formProps));
  assert.match(html, /fluxo-editor-form/);
  assert.doesNotMatch(html, /class="fluxo-paper"/);
  for (const key of Object.keys(p.project.fields).filter(key => !['theme', 'backgroundColor1', 'backgroundColor2', 'category'].includes(key))) {
    assert.match(html, new RegExp(`name="${key}"`));
  }
  const nodes = elements(FluxoFichaSheet(formProps));
  nodes.find(node => node.props?.name === 'collection').props.onChange({ target: { value: 'Verão 27/28' } });
  assert.equal(changes.at(-1).fields.collection, 'Verão 27/28');
});

test('scaled and adjacent previews display the data without duplicate editable controls', () => {
  const project = model.createFluxoFicha();
  project.fields.reference = '5C-66008A';
  project.fields.construction = 'Conservar todos os acabamentos\nEtiqueta interna';
  project.photos = [{ src: null, caption: 'Bordado espelhado' }];
  project.measurements = [{ point: 'Comprimento', tolerance: '0,5', values: { '4': '46' } }];
  for (const tab of ['ficha', 'fotos', 'complementos']) {
    const html = renderToStaticMarkup(React.createElement(FluxoFichaSheet, { ...props(project, tab), readOnly: true }));
    assert.doesNotMatch(html, /<(input|textarea|select|button)\b/);
    assert.match(html, /5C-66008A/);
    if (tab === 'ficha') assert.match(html, /Etiqueta interna/);
    if (tab === 'fotos') assert.match(html, /Bordado espelhado/);
    if (tab === 'complementos') assert.match(html, /Comprimento/);
  }
});

test('the preview stage shows the garment, photos and measurements as distinct pages of the same reference', () => {
  const project = model.createFluxoFicha(); project.fields.reference = 'ATUAL';
  project.fields.construction = 'Acabamento da peça';
  project.photos = [{ src: null, caption: 'Detalhe fotografado' }];
  project.measurements = [{ point: 'Comprimento', tolerance: '', values: { '4': '46' } }];
  const html = renderToStaticMarkup(React.createElement(FluxoFichaWorkspace, {
    project, tab: 'fotos', photoPage: 0, busy: false, index: 1, count: 3,
    previous: { id: 'atual:ficha', reference: 'ATUAL', project, index: 0, tab: 'ficha', photoPage: 0, label: 'Ficha da peça' },
    next: { id: 'atual:complementos', reference: 'ATUAL', project, index: 2, tab: 'complementos', photoPage: 0, label: 'Materiais e medidas' },
    onPrevious() {}, onNext() {}, actions: null, exports: null,
    children: React.createElement(FluxoFichaSheet, { ...props(project, 'fotos'), presentation: 'form' }),
  }));
  for (const text of ['ATUAL', 'Acabamento da peça', 'Detalhe fotografado', 'Comprimento', 'Página 02 de 03', 'Ajustar (98%)', '100% A4', 'Tela cheia', 'Diminuir zoom', 'Aumentar zoom']) assert.ok(html.includes(text), text);
  assert.equal((html.match(/class="fluxo-paper"/g) || []).length, 3);
  assert.equal((html.match(/name="theme"/g) || []).length, 1);
  assert.equal((html.match(/Acabamento da peça/g) || []).length, 1, 'only one garment page per reference');
  assert.match(html, /aria-label="Página anterior"/);
  assert.match(html, /aria-label="Próxima página"/);
  assert.match(html, /<aside[^>]*class="fluxo-editor-sidebar"/);
  assert.match(html, /fluxo-adjacent-previous/);
  assert.match(html, /fluxo-adjacent-next/);
});

test('automatic fit contains both A4 dimensions inside the preview stage', () => {
  for (const [width, height, sheetHeight] of [[1256, 732, 1155], [350, 440, 1155], [700, 600, 3000]]) {
    const scale = fluxoPreviewFit(width, height, sheetHeight);
    assert.ok(794 * scale <= (width - 16) * 0.98 + 0.01);
    assert.ok(sheetHeight * scale <= (height - 16) * 0.98 + 0.01);
  }
});

test('each reference starts with one garment page, followed by all photo pages and the materials page', () => {
  const project = model.createFluxoFicha();
  project.photos = Array.from({ length: 6 }, (_, i) => ({ src: null, caption: `Foto ${i + 1}` }));
  const nav = fluxoFichaPageNavigation(project, 'ficha');
  assert.deepEqual(Array.from(nav.pages, page => [page.key, page.tab, page.photoPage]), [
    ['ficha', 'ficha', 0], ['fotos-0', 'fotos', 0], ['fotos-1', 'fotos', 1], ['complementos', 'complementos', 0],
  ]);
  assert.equal(nav.index, 0); assert.equal(nav.count, 4);
  assert.equal(nav.next.key, 'fotos-0'); assert.equal(nav.previous.key, 'complementos');
  assert.equal(fluxoFichaPageNavigation(project, 'fotos-0').next.key, 'fotos-1');
  assert.equal(fluxoFichaPageNavigation(project, 'fotos-1').next.key, 'complementos');
  assert.equal(fluxoFichaPageNavigation(project, 'complementos').next.key, 'ficha');
  project.photos = Array.from({ length: 40 }, () => ({ src: null, caption: '' }));
  const full = fluxoFichaPageNavigation(project, 'ficha');
  assert.equal(full.count, 12); assert.equal(full.pages.filter(page => page.tab === 'ficha').length, 1);
});

test('an empty photo page stays available and removing photos keeps navigation on the last remaining photo page', () => {
  const project = model.createFluxoFicha();
  let nav = fluxoFichaPageNavigation(project, 'ficha');
  assert.equal(nav.next.tab, 'fotos'); assert.equal(nav.next.photoPage, 0);
  project.photos = Array.from({ length: 4 }, () => ({ src: null, caption: '' }));
  nav = fluxoFichaPageNavigation(project, 'fotos-1');
  assert.equal(nav.current.key, 'fotos-0'); assert.equal(nav.index, 1);
  project.photos = [];
  nav = fluxoFichaPageNavigation(project, 'fotos-1');
  assert.equal(nav.current.key, 'fotos-0'); assert.equal(nav.count, 3);
});

test('preset dropdowns preserve imported values and changing the size group retains existing measurements', () => {
  const project = model.createFluxoFicha();
  Object.assign(project.fields, { stylist: 'Ana', designer: 'Antigo responsável', patternMaker: 'Rose', map: '10', sizes: '3-5-7' });
  project.measurements = [{ point: 'Comprimento', tolerance: '', values: { '5': '46' } }];
  const changes = []; const p = { ...props(project), presentation: 'form', onChange: next => changes.push(next) };
  const nodes = elements(FluxoFichaSheet(p));
  for (const key of ['stylist', 'designer', 'patternMaker', 'map', 'sizes']) {
    const control = nodes.find(node => node.type === 'select' && node.props.name === key);
    assert.ok(control, key);
    assert.equal(control.props.value, project.fields[key]);
    assert.ok(elements(control).some(node => node.type === 'option' && node.props.value === project.fields[key]));
  }
  nodes.find(node => node.props.name === 'sizes').props.onChange({ target: { value: 'M-G-GG-EX' } });
  assert.equal(changes.at(-1).fields.sizes, 'M-G-GG-EX');
  assert.equal(model.parseFluxoFicha(changes.at(-1)).measurements[0].values['5'], '46');
});

test('each component opens the catalog selector and the chosen color survives saving without replacing adjacent components', () => {
  const project = model.createFluxoFicha();
  project.colorParts = ['Peça', 'Debrum'];
  project.colors = [{ color: 'Cores', quantity: '100%', values: ['Off', 'Rosa'] }, { color: 'Combinação 2', quantity: '50%', values: ['Azul', 'Branco'] }];
  const requests = [];
  const nodes = elements(FluxoFichaSheet({ ...props(project), presentation: 'form', onRequestColor: target => requests.push(target) }));
  nodes.find(node => node.props['aria-label'] === 'Escolher cor da cartela para Debrum (cor 1)').props.onClick();
  assert.deepEqual({ ...requests[0] }, { row: 0, part: 1 });
  const next = applyFluxoCatalogColor(project, requests[0], { name: 'Azul Oceano', reference: '17-4540', paletteTitle: 'Verão 27/28' });
  const reopened = model.parseFluxoFicha(JSON.parse(JSON.stringify(next)));
  assert.equal(reopened.colors[0].values[1], 'Azul Oceano · 17-4540 · Verão 27/28');
  assert.equal(reopened.colors[0].values[0], 'Off');
  assert.equal(reopened.colors[1].values[1], 'Branco');
  assert.equal(project.colors[0].values[1], 'Rosa');
  assert.throws(() => applyFluxoCatalogColor(project, { row: 9, part: 0 }, { name: 'Azul', reference: '17-4540' }));
});

test('the catalog picker uses live palettes and their active printer profile in a native dialog', () => {
  const palettes = [{ id: 'teste', title: 'Verão 27/28', season: 'summer', seasonLabel: 'Verão', printer: 'Digital', sequence: 1,
    items: [['Azul Oceano', '17-4540', '#112233', '', '']] }];
  const html = renderToStaticMarkup(React.createElement(FichaColorPickerModal, {
    isOpen: true, nativeDialog: true, palettes, activePrinterId: 'mimaki', printerOverrides: { 'teste:0': '#abcdef' },
    onClose() {}, onSelectColor() {}, title: 'Escolher cor da cartela — Peça',
  }));
  assert.match(html, /<dialog[^>]+aria-label="Escolher cor da cartela — Peça"/);
  assert.match(html, /Azul Oceano/); assert.match(html, /17-4540/); assert.match(html, /Verão 27\/28/);
  assert.match(html, /#ABCDEF/);
  assert.equal((html.match(/role="dialog"/g) || []).length, 0);
  const legacy = renderToStaticMarkup(React.createElement(FichaColorPickerModal, { isOpen: true, palettes, onClose() {}, onSelectColor() {} }));
  assert.match(legacy, /role="dialog"/);
  assert.doesNotMatch(legacy, /<dialog\b/);
});
