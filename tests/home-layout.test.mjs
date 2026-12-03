import test from 'node:test';
import assert from 'node:assert/strict';
import { moduleLoader } from './fluxo-test-helpers.mjs';
let layout = {};
try { layout = moduleLoader()('../ui/src/utils/homeLayout.ts'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const required = name => { assert.equal(typeof layout[name], 'function', `Missing responsive behavior: ${name}`); return layout[name]; };
test('restored windows keep the mobile-shaped logo above the search instead of growing through it', () => {
  const scaleFor = required('getHomeCompositionScale');
  for (const [width,height] of [[650,660],[700,600],[600,520],[430,640],[390,780],[320,640]]) {
    const scale = scaleFor(width,height,true);
    const logoBottom = .1 * height + 303 * scale;
    assert.ok(logoBottom + 10 <= .331 * height, `Logo overlaps search at ${width} × ${height}`);
  }
});
test('the existing tall phone and full desktop composition keep their scale', () => {
  const scaleFor = required('getHomeCompositionScale');
  assert.ok(Math.abs(scaleFor(390,780,true)-390/790)<.00001);
  assert.ok(Math.abs(scaleFor(1664,848,false)-912/1143)<.00001);
});
test('three complete palette cards fit between the arrows and regain size when the window grows', () => {
  const fit = required('fitHomeCarousel');
  assert.ok(963 * fit(500,963,.7) <= 500.01);
  assert.ok(963 * fit(368,963,.7) <= 368.01);
  assert.equal(fit(800,963,.7),.7);
  assert.ok(fit(500,963,.7)>fit(368,963,.7));
  assert.ok(706 * fit(232,706,.34) <= 232.01);
  assert.equal(fit(302,706,.4146),.4146);
});
