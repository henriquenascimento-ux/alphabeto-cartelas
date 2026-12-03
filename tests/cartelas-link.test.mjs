import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleLoader } from './fluxo-test-helpers.mjs';

function loadCatalog(getRow) {
  const sharedStorage = {
    getSharedStorage: () => ({ db: { prepare() { return { bind() { return this; }, first: getRow }; } } }),
    sharedJson: (payload, status, headers) => Response.json(payload, {
      status, headers: { 'Cache-Control': 'no-store', ...headers },
    }),
  };
  const entry = moduleLoader({
    '../../../server/shared-storage': sharedStorage,
    '@/app/server/shared-storage': sharedStorage,
  });
  return {
    route: entry('../app/api/cartelas/catalogo/route.ts'),
    samples: entry('../ui/src/utils/catalogSampleIds.ts'),
  };
}

test('public catalog exports all default palettes and the same cards as Cartelas', async () => {
  const { route } = loadCatalog(async () => null);
  const response = await route.GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const { palettes } = await response.json();
  assert.ok(palettes.length > 15);
  const samples = palettes.flatMap((palette) => palette.colors);
  const references = [
    ['Melância', '17-1842 TPG', '#E92070'],
    ['Floral', '15-2215 TPG', '#F8B5D1'],
    ['Doce Ameixa', '16-3520 TPG', '#D9AAE6'],
  ];
  for (const [name, reference, hex] of references) {
    assert.ok(samples.some((sample) => sample.name === name && sample.reference === reference && sample.hex === hex), name);
  }
});

test('links survive a rename, hex change and removal of a preceding legacy sample', async () => {
  const palette = { id: 'cartela-123', title: 'Coleção teste', items: [
    ['Primeira', '11-1111', '#112233', 'none', ''],
    ['Ameixa', '12-1234', '#DD77AA', 'none', ''],
  ] };
  let state = {
    palettes: [palette],
    printerProfiles: [{ id: 'cores-digitais', overrides: { 'cartela-123:1': '#AA44DD' } }],
  };
  const { route, samples } = loadCatalog(async () => ({ payload_json: JSON.stringify(state), updated_at: '2026-10-01' }));
  const read = async () => (await (await route.GET()).json()).palettes[0].colors;
  let original = await read();
  assert.equal(original[1].hex, '#AA44DD');
  const linked = original[1].id;
  const identified = samples.identifyPaletteSamples(palette);
  identified.items = identified.items.slice(1);
  identified.items[0] = { ...identified.items[0], name: 'Doce Ameixa', reference: '16-3520' };
  state = { palettes: [identified], printerProfiles: samples.shiftPaletteOverrides(state.printerProfiles, palette.id, 0) };
  original = await read();
  assert.deepEqual(original, [{ id: linked, name: 'Doce Ameixa', reference: '16-3520 TPG', hex: '#AA44DD' }]);

  state.printerProfiles[0].overrides['cartela-123:0'] = '#D9AAE6';
  assert.equal((await read())[0].hex, '#D9AAE6');
  assert.equal((await read())[0].id, linked);
});
