import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const localFetch = async input => {
  const src = String(input);
  if (src.startsWith('/assets/')) return new Response(readFileSync(new URL('../public' + src, import.meta.url)));
  return fetch(input);
};
const load = moduleLoader({}, { fetch: localFetch });
const model = load('../ui/src/utils/fluxoFicha.ts');
const { createFluxoPdf } = load('../ui/src/utils/fluxoFichaPdf.ts');
const { applyFluxoCatalogColor } = load('../ui/src/utils/fluxoFichaChoices.ts');
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
async function inspect(blob) {
  const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), useSystemFonts: true });
  const document = await task.promise; const texts = [], pages = [], items = [];
  try {
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i); const content = await page.getTextContent();
      texts.push(content.items.map(item => item.str).join(' ')); pages.push(page.view); items.push(...content.items.filter(item => item.str?.trim()));
    }
    return { count: document.numPages, text: texts.join(' '), pages, items };
  } finally { await task.destroy(); }
}

test('PDF follows the supplied model with searchable Portuguese text and no empty legacy pages', async () => {
  const p = model.parseFluxoFicha(JSON.parse(readFileSync(new URL('../public/assets/fluxo-ficha/modelos/66455.json', import.meta.url))));
  const result = await inspect(await createFluxoPdf(p, new Date('2026-10-09T15:00:00Z')));
  assert.equal(result.count, 2);
  for (const text of ['10F-66455', 'Descrição do Modelo:', 'Karen', 'Henrique', 'Sereia', 'rosado', 'cordão aplicado']) assert.ok(result.text.includes(text), text);
  for (const bounds of result.pages) { assert.ok(Math.abs(bounds[2] - 595.28) < .02); assert.ok(Math.abs(bounds[3] - 841.89) < .02); }
});

test('selected catalog names, references, palette and preset fields appear in the exported PDF', async () => {
  let project = model.createFluxoFicha();
  Object.assign(project.fields, { reference: 'TESTE-01', stylist: 'ANA', designer: 'RAFAEL', patternMaker: 'CIDA', map: 'DEZEMBRO', sizes: 'P-M-G-GG' });
  project = applyFluxoCatalogColor(project, { row: 0, part: 0 }, { name: 'Azul Oceano', reference: '17-4540', paletteTitle: 'Verão 27/28' });
  const result = await inspect(await createFluxoPdf(model.parseFluxoFicha(JSON.parse(JSON.stringify(project)))));
  for (const value of ['ANA', 'RAFAEL', 'CIDA', 'DEZEMBRO', 'P-M-G-GG', 'Azul Oceano', '17-4540', 'Verão 27/28']) assert.ok(result.text.includes(value), value);
});

test('100-line photo captions continue without losing lines or placing text outside the page', async () => {
  const p = model.createFluxoFicha();
  p.photos = [{ src: '/assets/fluxo-ficha/modelos/66455-p2-im3.jpg', caption: Array(100).fill('X').join('\n') }, { src: null, caption: 'ok' }, { src: null, caption: 'ok' }];
  const result = await inspect(await createFluxoPdf(p));
  assert.equal((result.text.match(/\bX\b/g) || []).length, 100);
  assert.ok(result.items.every(item => item.transform[5] >= 14 && item.transform[5] <= 830));
});

test('a 110-line material cell splits into continuation rows with repeated table headers', async () => {
  const p = model.createFluxoFicha();
  p.materials = [{ item: Array(110).fill('X').join('\n'), code: 'BT-01', color: 'Azul', quantity: '1', unit: 'un', placement: 'Costas' }];
  const result = await inspect(await createFluxoPdf(p));
  assert.equal((result.text.match(/\bX\b/g) || []).length, 110);
  assert.ok(result.items.every(item => item.transform[5] >= 14 && item.transform[5] <= 830));
  assert.ok((result.text.match(/Aplicação/g) || []).length >= 2);
});

test('the longest accepted reference remains within the page margins in the header and body', async () => {
  const p = model.createFluxoFicha(); p.fields.reference = 'W'.repeat(80);
  const result = await inspect(await createFluxoPdf(p));
  assert.ok(result.items.every(item => item.transform[4] >= 20 && item.transform[4] + item.width <= 578));
});

test('long descriptions and 80-row materials/measurements continue without dropping any entries', async () => {
  const p = model.createFluxoFicha(); p.fields.reference = 'LONGA-01';
  p.fields.construction = Array.from({ length: 180 }, (_, i) => `Linha${i} — orientação de aplicação de botão na peça.`).join('\n');
  p.fields.artwork = 'ÚLTIMA ORIENTAÇÃO DO DESENHO';
  p.materials = Array.from({ length: 80 }, (_, i) => ({ item: `Aviamento${i}`, code: '', color: '', quantity: '1', unit: 'un', placement: 'Costas' }));
  p.measurements = Array.from({ length: 80 }, (_, i) => ({ point: `Medida${i}`, tolerance: '0,5', values: { '2': '24', '4': '26' } }));
  p.productionNotes = 'ÚLTIMA NOTA DA PRODUÇÃO';
  const result = await inspect(await createFluxoPdf(p));
  assert.ok(result.count > 4);
  for (const value of ['Linha0', 'Linha179', 'ÚLTIMA ORIENTAÇÃO DO DESENHO', 'Aviamento79', 'Medida79', 'ÚLTIMA NOTA DA PRODUÇÃO']) assert.ok(result.text.includes(value), value);
});
