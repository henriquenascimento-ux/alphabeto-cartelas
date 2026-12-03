import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAt8AAAAASUVORK5CYII=';
const large = 'data:image/png;base64,' + 'A'.repeat(20 * 1024 * 1024);
let imported = PNG; let resized = 0; let options;
const load = moduleLoader({
  './industrialFichaImage': { readIndustrialFichaImage: async (file, opts) => { options = opts; return imported; } },
  './industrialFichaRender': { loadIndustrialImage: async () => ({ width: 3200, height: 3200 }) },
}, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage() { resized++; } }), toDataURL: () => PNG }) } });
const { readFluxoFichaImage } = load('../ui/src/utils/fluxoFichaImages.ts');
const model = load('../ui/src/utils/fluxoFicha.ts');

test('a converted image is reduced before entering the project if its PNG exceeds 10 MB', async () => {
  imported = large; resized = 0;
  const src = await readFluxoFichaImage(new File(['image'], 'foto.png'));
  assert.ok(resized > 0); assert.ok(model.isFluxoImageSource(src));
  const p = model.createFluxoFicha(); p.drawings.front = src;
  assert.doesNotThrow(() => model.parseFluxoFicha(p));
  assert.equal(options.trimMargins, false);
});
test('ordinary photos preserve their full frame and invalid converted data is rejected', async () => {
  imported = PNG; resized = 0;
  assert.equal(await readFluxoFichaImage(new File(['image'], 'foto.png')), PNG); assert.equal(resized, 0);
  imported = 'data:image/svg+xml;base64,AAAA';
  await assert.rejects(readFluxoFichaImage(new File(['image'], 'foto.png')));
});
