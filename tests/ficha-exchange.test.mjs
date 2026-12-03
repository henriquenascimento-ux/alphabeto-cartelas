import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
const { parseIllustratorFicha } = await server.ssrLoadModule('/ui/src/utils/fichaExchange.ts');
const catalog = JSON.parse(fs.readFileSync('extension/alpha-ficha/catalog.json', 'utf8'));
const palette = catalog.palettes[0];
const sample = palette.items[0];
const payload = {
  format: 'alphabeto-ficha',
  version: 1,
  source: 'illustrator-cep',
  ficha: {
    code: '66138',
    type: 'silk',
    fabric: 'Meia malha',
    colors: [{ name: sample[0], reference: sample[1], hex: sample[2], paletteId: palette.id, paletteTitle: palette.title, itemIndex: 0, tela: 1 }],
  },
};

test('recognizes a CEP ficha and preserves its catalog color', () => {
  const result = parseIllustratorFicha(JSON.stringify(payload), catalog.palettes);
  assert.equal(result.ficha.code, '66138');
  assert.equal(result.ficha.colors[0].paletteId, palette.id);
  assert.equal(result.ficha.colors[0].hex, sample[2]);
  assert.equal(result.missingColors, 0);
});

test('rejects foreign files and more than 14 colors', () => {
  assert.throws(() => parseIllustratorFicha('{}', catalog.palettes), /compatível/);
  const tooMany = structuredClone(payload);
  tooMany.ficha.colors = Array(15).fill(payload.ficha.colors[0]);
  assert.throws(() => parseIllustratorFicha(JSON.stringify(tooMany), catalog.palettes), /1 a 14/);
});

test('warns when a catalog sample changed after the extension was built', () => {
  const stale = structuredClone(payload);
  stale.ficha.colors[0].name = 'Nome modificado';
  assert.equal(parseIllustratorFicha(JSON.stringify(stale), catalog.palettes).missingColors, 1);
});

after(async () => server.close());
