import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const load = moduleLoader();
const model = load('../ui/src/utils/fluxoFicha.ts');

test('a complete reference, including related piece, materials and sizes, survives a portable roundtrip', () => {
  const project = model.createFluxoFicha();
  project.fields.reference = '5C-66008A'; project.fields.relatedReference = '5C-66008B';
  project.fields.description = 'Conjunto listrado'; project.fields.fabric = 'Popeline listrada';
  project.colorParts = ['Bata', 'Short'];
  project.colors = [{ color: 'Azul e branco', quantity: '100%', values: ['VAR: 0262', 'VAR: 0262'] }];
  project.materials = [{ item: 'Botão perolado', code: 'BT-01', color: 'Azul', quantity: '4', unit: 'un', placement: 'Costas' }];
  project.measurements = [{ point: 'Comprimento', tolerance: '0,5 cm', values: { '2': '42', '4': '46' } }];
  const restored = model.parseFluxoFicha(JSON.parse(JSON.stringify(project)));
  assert.equal(JSON.stringify(restored), JSON.stringify(project));
  assert.equal(restored.fields.relatedReference, '5C-66008B');
  assert.deepEqual([...model.fluxoSizes('P-M-G-GG')], ['P', 'M', 'G', 'GG']);
  assert.deepEqual([...model.fluxoSizes('Único')], ['Único']);
});

test('imported editable files reject unexpected versions, malformed tables and external images', () => {
  const p = model.createFluxoFicha();
  assert.throws(() => model.parseFluxoFicha({ ...p, version: 5 }));
  assert.throws(() => model.parseFluxoFicha({ ...p, colorParts: ['A'], colors: [{ color: 'Azul', quantity: '100%', values: ['a', 'b'] }] }));
  for (const src of ['https://tracker.test/photo.png', 'javascript:alert(1)', '/assets/fluxo-ficha/modelos/../bad.png', 'data:image/svg+xml;base64,AAAA']) {
    assert.throws(() => model.parseFluxoFicha({ ...p, drawings: { ...p.drawings, front: src } }));
  }
  assert.throws(() => model.parseFluxoFicha({ ...p, measurements: [{ point: 'Peito', tolerance: '', values: null }] }));
  assert.throws(() => model.parseFluxoFicha({ ...p, fields: { ...p.fields, sizes: Array.from({ length: 25 }, (_, i) => i).join('-') } }));
});

test('all eight supplied models have editable fields, original PDFs and actual extracted images', () => {
  const root = new URL('../public/assets/fluxo-ficha/modelos/', import.meta.url);
  const catalog = JSON.parse(readFileSync(new URL('index.json', root)));
  assert.equal(catalog.length, 8);
  for (const entry of catalog) {
    const p = model.parseFluxoFicha(JSON.parse(readFileSync(new URL(entry.id + '.json', root))));
    assert.ok(p.fields.reference); assert.ok(p.fields.description); assert.ok(p.fields.fabric);
    assert.ok(p.fields.construction); assert.ok(p.fields.artwork);
    assert.ok(existsSync(new URL(entry.id + '.pdf', root)));
    for (const src of model.fluxoImageSources(p)) assert.ok(existsSync(new URL('../public' + src, import.meta.url)), src);
  }
});
