import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const load = moduleLoader();
const api = load('../ui/src/utils/exportUtils.ts');
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const ficha = (overrides = {}) => ({
  id: 'sheet-1', referenceId: 'reference-1', code: 'Ref.Á-12', type: 'silk',
  placement: 'FRENTE', designer: 'João', patternMaker: 'Ângela', fabric: 'Algodão',
  observations: 'Ação: aplicação de botão. Não alterar a cor.', background: 'Branco',
  colors: [{ name: 'Azul', reference: '19-4052', hex: '#123ABC', paletteTitle: 'Verão 27/28' }],
  ...overrides,
});

function legacyModule() {
  assert.ok(existsSync(new URL('../ui/src/utils/legacyAi.ts', import.meta.url)), 'The real legacy AI writer must exist');
  return load('../ui/src/utils/legacyAi.ts');
}

test('reference PDF contains every sheet once in order, with one complete A4 page per sheet', async () => {
  assert.equal(typeof api.exportReferencePdf, 'function', 'PDF export must support a complete reference');
  const entries = Array.from({ length: 8 }, (_, index) => ficha({
    id: `sheet-${index + 1}`, type: index % 2 ? 'silk' : 'sublimation',
    designer: `Designer${index + 1}`, fabric: `Tecido${index + 1}`,
  }));
  const task = pdfjs.getDocument({ data: new Uint8Array(await (await api.exportReferencePdf(entries)).arrayBuffer()), useSystemFonts: true });
  const document = await task.promise;
  try {
    assert.equal(document.numPages, 8);
    for (let index = 0; index < 8; index++) {
      const page = await document.getPage(index + 1);
      assert.ok(Math.abs(page.view[2] - 595.28) < .1 && Math.abs(page.view[3] - 841.89) < .1);
      const content = await page.getTextContent();
      const text = content.items.map(item => item.str).join(' ');
      assert.ok(text.includes(`Designer${index + 1}`), `page ${index + 1} must have its own sheet`);
      assert.ok(text.includes(`Tecido${index + 1}`));
      assert.ok(content.items.filter(item => item.str?.trim()).every(item => item.transform[4] >= 0 && item.transform[5] >= 0 && item.transform[5] <= 841.89));
    }
  } finally { await task.destroy(); }
});

test('reference PDF rejects empty, mixed or repeated sheets instead of exporting a misleading document', async () => {
  assert.equal(typeof api.exportReferencePdf, 'function');
  await assert.rejects(api.exportReferencePdf([]), /ficha|referência/i);
  await assert.rejects(api.exportReferencePdf([ficha(), ficha({ id: 'other', referenceId: 'other-reference' })]), /mesma referência|referências diferentes/i);
  await assert.rejects(api.exportReferencePdf([ficha(), ficha()]), /duplicad/i);
});

test('embedded raster blocks declare their decoded byte count and close before later Illustrator objects', () => {
  const { LegacyAiDocument } = legacyModule();
  const doc = new LegacyAiDocument(36, 24);
  doc.addRgbImage({ width: 3, height: 2, rgb: new Uint8Array(18) }, 2, 2, 24, 16);
  const source = doc.toPostScript('Rectangular');
  assert.match(source, /\] 0 0 3 2 3 2 8 3 0 0 0 0\n%%BeginData: 18\nXI\n/);
  assert.match(source, /%000000000000000000000000000000000000\n%%EndData\n%AI5_EndRaster/);
});

test('grouped raster objects are finalized before subsequent images, text or group endings', () => {
  const { LegacyAiDocument } = legacyModule();
  const doc = new LegacyAiDocument(60, 40);
  const image = { width: 1, height: 1, rgb: new Uint8Array([255, 128, 0]) };
  doc.beginSheet(0, 'Ficha com foto', 0, 0);
  doc.addRgbImage(image, 2, 2, 8, 8);
  doc.addRgbImage(image, 12, 2, 8, 8);
  doc.text('Texto depois da foto', 2, 24);
  doc.addRgbImage(image, 2, 28, 8, 8);
  doc.endSheet();
  const source = doc.toPostScript('Imagens agrupadas');
  const rasters = [...source.matchAll(/%AI5_BeginRaster\n[\s\S]*?%AI5_EndRaster\n([^\n]+)/g)];
  assert.equal(rasters.length, 3);
  for (const raster of rasters) {
    // The native AI reader needs a paint terminator after a grouped raster;
    // %%EndData and %AI5_EndRaster alone don't finalize the image object.
    assert.equal(raster[1], 'F', 'A raster must finish before the next native object is read');
  }
});

test('AI export is Illustrator PostScript with vector geometry, editable text and honest provenance', async () => {
  const output = await api.exportFichaAi(ficha());
  const source = await output.text();
  assert.match(source, /^%!PS-Adobe-3\.0/);
  assert.doesNotMatch(source, /^%PDF-|Creator: Adobe Illustrator/);
  assert.match(source, /^%%Creator: ALPHABETO/m);
  assert.match(source, /^%AI5_FileFormat /m);
  assert.match(source, /^\d+(?:\.\d+)? \d+(?:\.\d+)? m$/m);
  assert.match(source, /^0 To$/m);
  assert.match(source, /\) Tx\n/);
  assert.match(source, /\n%%EOF\n?$/);
});

test('one-reference export groups every A4 sheet once on a single canvas', async () => {
  assert.equal(typeof api.exportReferenceAi, 'function', 'Reference export must be available');
  const source = await (await api.exportReferenceAi([
    ficha(), ficha({ id: 'sheet-2', type: 'sublimation', designer: 'Maria' }),
  ])).text();
  assert.match(source, /^%%Pages: 1$/m);
  assert.equal((source.match(/^%ALPHABETO_BeginSheet:/gm) || []).length, 2);
  assert.equal((source.match(/^%ALPHABETO_EndSheet$/gm) || []).length, 2);
  assert.match(source, /\(Maria\) Tx/);
  const bounds = source.match(/^%%HiResBoundingBox: 0 0 ([\d.]+) ([\d.]+)$/m);
  assert.ok(bounds, 'Exact canvas bounds are required');
  assert.ok(Number(bounds[1]) >= 2 * 595 && Number(bounds[2]) >= 841, 'Two full A4 sheets must fit without overlap');
});

test('empty and mixed-reference exports reject instead of combining unrelated work', async () => {
  assert.equal(typeof api.exportReferenceAi, 'function');
  await assert.rejects(api.exportReferenceAi([]), /ficha|referência/i);
  await assert.rejects(api.exportReferenceAi([ficha(), ficha({ id: 'other', code: 'Other' })]), /mesma referência|referências diferentes/i);
  await assert.rejects(api.exportReferenceAi([ficha(), ficha({ id: 'other', referenceId: 'another-reference' })]), /mesma referência|referências diferentes/i);
});

test('reference filenames retain spelling and reject names that would collide or fail on Windows', () => {
  assert.equal(api.generateFichaFilename(ficha(), 'ai'), 'Ref.Á-12.ai');
  for (const code of ['', ' ', 'A/B', 'A\\B', 'A:B', 'A*B', 'A?B', 'A"B', 'A<B', 'A>B', 'A|B', 'A\u0000B', '.', '..', 'A.', 'A ', 'CON', 'prn', 'NUL.txt', 'COM1', 'LPT9.foo']) {
    assert.throws(() => api.generateFichaFilename(ficha({ code }), 'ai'), /referência|nome|caractere|reservado/i, JSON.stringify(code));
  }
  assert.equal(api.generateFichaFilename(ficha({ code: 'ABC' }), 'pdf'), 'abc_ficha.pdf', 'Existing PDF names are unchanged');
});

test('legacy text encodes Portuguese and punctuation as explicit bytes, and safely escapes PostScript syntax', () => {
  const { encodeLegacyAiText } = legacyModule();
  assert.equal(encodeLegacyAiText('Ação — Ângela · (teste) \\'), '(A\\347\\343o \\227 \\302ngela \\267 \\(teste\\) \\\\)');
  assert.throws(() => encodeLegacyAiText('emoji 😀'), /caractere|texto|Unicode/i);
});

test('a supplied image that cannot be loaded fails the export visibly', async () => {
  await assert.rejects(api.exportFichaAi(ficha({ imageData: 'not-an-image' })), /imagem/i);
  await assert.rejects(api.exportFichaAi(ficha({ closeupImageData: 'not-an-image' })), /imagem/i);
});

test('embedded raster data is self-contained and retains RGB sample bytes', async () => {
  const { LegacyAiDocument } = legacyModule();
  const doc = new LegacyAiDocument(20, 20);
  doc.addRgbImage({ width: 2, height: 2, rgb: new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]) }, 2, 2, 16, 16);
  const source = await doc.toBlob('Raster').text();
  assert.match(source, /%AI5_BeginRaster\n/);
  assert.match(source, /8 3 0 0 0 0\n%%BeginData: 12\nXI\n/);
  assert.match(source, /%FF000000FF000000FFFFFFFF\n/i);
  assert.doesNotMatch(source, /\bXF\b|https?:\/\//);
});

test('native path attributes precede path geometry in Illustrator grammar', () => {
  const { LegacyAiDocument } = legacyModule();
  const doc = new LegacyAiDocument(30, 30);
  doc.setFillColor(255, 0, 0); doc.rect(1, 1, 10, 10, 'F');
  doc.roundedRect(12, 1, 10, 10, 2, 2, 'FD');
  doc.line(1, 20, 20, 20);
  const lines = doc.toPostScript('Paths').split('\n');
  for (let index = 0; index < lines.length; index++) {
    if (/^[\d.]+ [\d.]+ m$/.test(lines[index])) assert.match(lines[index - 1], / w$/, 'Paint state must be complete before a path starts');
  }
});

test('legacy export rejects an oversized canvas before attempting to draw its sheets', async () => {
  const { LegacyAiDocument } = legacyModule();
  assert.throws(() => new LegacyAiDocument(7201, 100), /limite|dimens|legado/i);
  assert.throws(() => new LegacyAiDocument(Infinity, 100), /limite|dimens|legado/i);
  await assert.rejects(api.exportReferenceAi(Array.from({ length: 100 }, (_, index) => ficha({ id: `large-${index}` }))), /limite|dimens|legado/i);
});

test('font encoding and long Portuguese text use short ASCII source lines', () => {
  const { LegacyAiDocument } = legacyModule();
  const doc = new LegacyAiDocument(600, 100);
  doc.text('Ação '.repeat(50), 10, 20);
  const source = doc.toPostScript('Á'.repeat(100));
  assert.ok([...source].every(character => character.charCodeAt(0) < 128));
  assert.ok(source.split('\n').every(line => line.length <= 128), 'Long glyph tables and escaped text must not exceed legacy line buffers');
});

test('Ghostscript renders editable primitives, encoded text and the embedded RGB image in the correct orientation', t => {
  const probe = spawnSync('gs', ['--version'], { encoding: 'utf8' });
  if (probe.status !== 0) { t.skip('Ghostscript is unavailable; Illustrator interoperability is not inferred'); return; }
  const { LegacyAiDocument } = legacyModule();
  const doc = new LegacyAiDocument(36, 24);
  doc.setFillColor(255, 255, 255); doc.rect(0, 0, 36, 24, 'F');
  doc.addRgbImage({ width: 3, height: 2, rgb: new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 255, 255, 255, 0, 255, 255, 255, 0]) }, 2, 2, 24, 16);
  doc.setFillColor(255, 128, 0); doc.setDrawColor(0, 0, 255); doc.setLineWidth(2); doc.rect(29, 3, 4, 12, 'FD');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(2); doc.setTextColor(0, 0, 0); doc.text('Ação', 2, 22);
  const dir = mkdtempSync(join(tmpdir(), 'alphabeto-legacy-ai-'));
  try {
    const input = join(dir, 'raster.ai'); const output = join(dir, 'raster.ppm');
    writeFileSync(input, doc.toPostScript('Raster'));
    const result = spawnSync('gs', ['-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-dEPSCrop', '-r72', '-sDEVICE=ppmraw', `-sOutputFile=${output}`, input], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const file = readFileSync(output);
    const header = file.toString('latin1').match(/^P6\s+(?:#[^\n]*\n\s*)?(\d+)\s+(\d+)\s+255\s/);
    assert.ok(header, 'Ghostscript should emit a readable RGB pixmap');
    const width = Number(header[1]);
    assert.equal(width, 36); assert.equal(Number(header[2]), 24);
    const pixel = (x, y) => [...file.subarray(header[0].length + (y * width + x) * 3, header[0].length + (y * width + x) * 3 + 3)];
    assert.deepEqual(pixel(0, 0), [255, 255, 255], 'Vector fill colors must survive the rendering procset');
    assert.deepEqual(pixel(5, 5), [255, 0, 0]);
    assert.deepEqual(pixel(13, 5), [0, 255, 0]);
    assert.deepEqual(pixel(21, 5), [0, 0, 255]);
    assert.deepEqual(pixel(5, 13), [0, 255, 255]);
    assert.deepEqual(pixel(13, 13), [255, 0, 255]);
    assert.deepEqual(pixel(21, 13), [255, 255, 0]);
    assert.deepEqual(pixel(31, 8), [255, 128, 0], 'Vector fill channels retain their values');
    assert.deepEqual(pixel(29, 8), [0, 0, 255], 'Stroke color stays independent of fill color');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
