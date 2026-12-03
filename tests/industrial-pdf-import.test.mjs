import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { moduleLoader, elements } from './fluxo-test-helpers.mjs';
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAMCAIAAADQ/GvKAAAAEklEQVR4nGP43yCAFTGMSqAjAAu0laGDVYcvAAAAAElFTkSuQmCC';
const load = moduleLoader();
const model = load('../ui/src/utils/industrialFicha.ts');
const fixture = () => ({ ...model.createIndustrialProject(), imported_pdf: { name: '70000 - ALPHABETO.pdf', pages: [{ image: png, width: 595.28, height: 841.89 }, { image: png, width: 841.89, height: 595.28 }] } });

test('all imported PDF pages survive parsing and editable backup round trips with their original proportions', () => {
  const project = model.parseIndustrialProject(fixture());
  assert.equal(project.imported_pdf?.pages.length, 2);
  assert.equal(project.imported_pdf.pages[1].width, 841.89);
  assert.equal(project.imported_pdf.pages[1].height, 595.28);
  const backup = model.desktopIndustrialPayload(fixture());
  assert.ok(backup.version > 4, 'older version-4 readers must reject PDF backups instead of silently dropping the document');
  assert.equal(backup.imported_pdf.pages[0].image, png.split(',')[1]);
  assert.deepEqual(JSON.parse(JSON.stringify(model.parseIndustrialProject(backup))), JSON.parse(JSON.stringify(project)));
  assert.equal(model.createIndustrialProject().imported_pdf, undefined);
});

test('invalid, excessive or unsafe imported PDF pages are rejected instead of entering the library', () => {
  for (const change of [pdf => { pdf.pages = []; }, pdf => { pdf.pages = Array(41).fill(pdf.pages[0]); }, pdf => { pdf.pages[0].image = 'https://other.test/page.png'; }, pdf => { pdf.pages[0].width = 0; }, pdf => { pdf.pages[0].height = Infinity; }]) {
    const project = fixture(); change(project.imported_pdf);
    assert.throws(() => model.parseIndustrialProject(project));
  }
});

test('Open file accepts PDF and imported documents show page navigation without nesting a second ficha template', () => {
  for (const project of [model.createIndustrialProject(), fixture()]) {
    let first = true;
    const react = { ...React, useState(initial) { const value = first ? project : typeof initial === 'function' ? initial() : initial; first = false; return [value, () => {}]; }, useEffect() {}, useRef: value => ({ current: value }), useCallback: fn => fn };
    const { IndustrialFichasView } = moduleLoader({ react })('../ui/src/components/IndustrialFichasView.tsx');
    const nodes = elements(IndustrialFichasView({ isActive: true, isAdminUnlocked: false, onRequestAdminUnlock() {}, onShowToast() {} }));
    assert.ok(nodes.some(n => n.type === 'input' && n.props.type === 'file' && n.props.accept.includes('.json') && n.props.accept.includes('.pdf')));
    if (project.imported_pdf) {
      assert.equal(nodes.filter(n => n.props.role === 'tab').length, 2);
      assert.equal(nodes.find(n => n.type === 'img' && n.props.alt === 'Página 1 do PDF importado').props.src, png);
      assert.ok(!nodes.some(n => n.props.className === 'industrial-live-sheet'));
    }
  }
});

test('PDF export keeps all imported pages in order, including landscape, and supports the selected page', async () => {
  const context = new Proxy({ measureText: text => ({ width: text.length * 6 }), getImageData: () => ({ data: new Uint8ClampedArray([255, 255, 255, 255]) }) }, { get: (target, key) => key in target ? target[key] : () => {} });
  const { industrialPdf } = moduleLoader({}, { Image: class { width = 1; height = 1; set src(value) { this.onload(); } }, document: { createElement: () => ({ getContext: () => context, toDataURL: () => png }) } })('../ui/src/utils/industrialFichaRender.ts');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const inspect = async blob => {
    const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
    try { const pdf = await task.promise; return await Promise.all(Array.from({ length: pdf.numPages }, async (_, i) => (await pdf.getPage(i + 1)).view)); }
    finally { await task.destroy(); }
  };
  const pages = await inspect(await industrialPdf(fixture(), 'numeric'));
  assert.equal(pages.length, 2);
  assert.ok(Math.abs(pages[0][2] - 595.28) < .02 && Math.abs(pages[0][3] - 841.89) < .02);
  assert.ok(Math.abs(pages[1][2] - 841.89) < .02 && Math.abs(pages[1][3] - 595.28) < .02);
  const selected = await inspect(await industrialPdf(fixture(), 'numeric', 'pdf-1'));
  assert.equal(selected.length, 1); assert.ok(selected[0][2] > selected[0][3]);
});
