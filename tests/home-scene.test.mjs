import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { moduleLoader, elements } from './fluxo-test-helpers.mjs';
let scene = {};
try { scene = moduleLoader()('../ui/src/utils/homeScene.ts'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const required = name => { assert.equal(typeof scene[name], 'function', `Missing scene behavior: ${name}`); return scene[name]; };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.00001, `${actual} should equal ${expected}`);

test('scene preserves desktop cover and matches the mobile sketch with the complete left tower', () => {
  const layout = required('getHomeSceneLayout');
  const original = layout(2048, 1143, false);
  close(original.scale, 1); close(original.x, 0); close(original.y, 0);
  const desktop = layout(1200, 800, false);
  close(desktop.visibleLeft, 0); close(desktop.visibleRight, 1714.5); close(desktop.y, 0);
  const phone = layout(390, 780, true);
  close(phone.visibleLeft, 0); assert.ok(phone.visibleRight <= 836);
  close(phone.y + 1063 * phone.scale, 780);
  assert.ok(phone.y > 200, 'The portrait framing reserves clear sky above the factory.');
  const sketch = layout(1053, 2048, true);
  assert.ok(Math.abs(sketch.x + 20 * sketch.scale - 23) < 3, 'Facade logo must match the supplied sketch horizontally.');
  assert.ok(Math.abs(sketch.y + 385 * sketch.scale - 1195) < 3, 'Facade logo must match the supplied sketch vertically.');
  for (const [width, height] of [[320, 640], [390, 780], [430, 932], [600, 600], [700, 360]]) {
    const frame = layout(width, height, true);
    close(frame.x, 0);
    assert.ok(scene.HOME_MOBILE_SCENE.sceneWidth * frame.scale >= width, 'The portrait image must cover the entire width.');
    assert.ok(scene.HOME_MOBILE_SCENE.top * frame.scale + frame.y <= 0.00001, 'The supplied portrait must cover the top without a synthetic sky extension.');
    close(frame.y + 1063 * frame.scale, height);
    close(frame.y - frame.skyOffset * frame.scale, Math.min(frame.y, 0));
  }
  const wide = layout(1920, 600, false);
  close(wide.x, 0); close(wide.y, -235.78125); close(wide.scale, 0.9375);
  assert.equal(layout(0, 780, true), null);
  assert.equal(layout(390, Infinity, true), null);
});

test('the facade logo and both fans stay visible when Chrome gains standalone height or the desktop window narrows', () => {
  const layout = required('getHomeSceneLayout');
  for (const [width, height] of [[1664, 912], [1664, 1006], [944, 800], [544, 800]]) {
    const frame = layout(width, height, false);
    // Source landmarks: facade lettering and the two complete fan housings.
    for (const [left, right] of [[20, 330], [9.03, 70.69], [269.48, 338.97]]) {
      assert.ok(frame.x + left * frame.scale >= 0, `The left facade is clipped at ${width} × ${height}.`);
      assert.ok(frame.x + right * frame.scale <= width, `The facade must fit inside ${width} × ${height}.`);
    }
  }
  const chrome = layout(1664, 912, false);
  close(chrome.x, 0); close(chrome.scale, .8125); close(chrome.y, -8.34375);
});

test('staggered cloud columns never stack or merge throughout long playback and cover crops', () => {
  const layout = required('getHomeSceneLayout'), tracksFor = required('getCloudTracks');
  for (const viewport of [[390, 780, true], [1200, 800, false], [1920, 600, false]]) {
    const frame = layout(...viewport);
    const tracks = tracksFor(frame);
    assert.equal(tracks.length, 9);
    assert.equal(new Set(tracks.map(track => track.driftDuration)).size, 9);
    for (const track of tracks) {
      assert.ok(track.from > frame.visibleRight);
      assert.ok(track.to + track.width < frame.visibleLeft);
      assert.ok(track.from > track.middle && track.middle > track.to);
      close(track.from - track.middle, track.middle - track.to);
      assert.ok(track.duration >= 80 && track.duration <= 160);
    }
    const period = tracks[0].from - tracks[0].to;
    const initialGaps = [];
    for (const seconds of [0, 0.1, 20, 60, 108, 132, 159.99, 160, 300, 3600, 21600, 86400]) {
      const positions = tracks.map(track => {
        const x = track.from + ((track.phase + seconds / track.duration) % 1) * (track.to - track.from);
        return { ...track, center: ((x + track.width / 2) % period + period) % period };
      }).sort((a, b) => a.center - b.center);
      const gaps = positions.map((cloud, i) => positions[(i + 1) % positions.length].center + (i === positions.length - 1 ? period : 0) - cloud.center);
      // Each cloud's bounded breeze may shift its center by 6px in either direction.
      assert.ok(Math.min(...gaps) - 12 >= 130, 'Clouds in different rows must never line up in one vertical column.');
      assert.ok(Math.max(...gaps) <= Math.max((frame.visibleRight - frame.visibleLeft) * .2, 200), 'The pattern must not develop oversized empty columns.');
      const sortedGaps = gaps.slice().sort((a, b) => a - b);
      if (!initialGaps.length) initialGaps.push(...sortedGaps);
      sortedGaps.forEach((gap, i) => close(gap, initialGaps[i]));
      positions.forEach((cloud, i) => assert.ok(Math.abs(cloud.top - positions[(i + 1) % positions.length].top) >= 60,
        'Adjacent columns must alternate high and low clouds.'));
      for (const a of positions) for (const b of positions) {
        if (a.id === b.id || a.top + a.height + 2 < b.top - 2 || b.top + b.height + 2 < a.top - 2) continue;
        const delta = Math.abs(a.center - b.center);
        assert.ok(Math.min(delta, period - delta) >= (a.width + b.width) / 2 + 12,
          'Staggered clouds must retain clearance even at the maximum breeze offsets.');
      }
    }
  }
});

test('coordinated clouds preserve the supplied PSD shapes and proportions across cover crops', () => {
  const tracksFor = required('getCloudTracks');
  const layout = required('getHomeSceneLayout');
  const nativeSizes = { 1: [3494, 1891], 2: [1891, 1045], 3: [1523, 707], 4: [1185, 599], 5: [590, 290], 6: [1204, 490], 7: [1159, 553] };
  assert.equal(new Set(scene.HOME_CLOUDS.map(cloud => cloud.sourceLayer)).size, 7);
  for (const cloud of scene.HOME_CLOUDS) {
    const [width, height] = nativeSizes[cloud.sourceLayer];
    close(cloud.width, width * 0.1); close(cloud.height, height * 0.1);
    assert.match(cloud.asset, /^clouds\/cloud-0[1-7]\.png$/);
  }
  for (const viewport of [[2048, 1143, false], [390, 780, true], [1200, 800, false]]) for (const cloud of tracksFor(layout(...viewport))) {
    const [width, height] = nativeSizes[cloud.sourceLayer];
    close(cloud.width, width * .1); close(cloud.height, height * .1);
    assert.ok(cloud.phase >= 0 && cloud.phase < 1);
  }
});

test('normalizing and rotating an elliptical rotor keeps the hub fixed and the housing perspective unchanged', () => {
  const frame = required('getRotorFrame')([90, 90], [60, 75, 0]);
  const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const turn = ([x, y]) => [-y, x];
  const center = apply(frame.toImage, turn(apply(frame.toUnit, [90, 90])));
  close(center[0], 90); close(center[1], 90);
  const edge = apply(frame.toImage, turn(apply(frame.toUnit, [150, 90])));
  close(edge[0], 90); close(edge[1], 165);
  const tilted = required('getRotorFrame')([84.5, 86.5], [67.247245464, 74.935635884, 34.34962781]);
  const still = apply(tilted.toImage, turn(apply(tilted.toUnit, [84.5, 86.5])));
  close(still[0], 84.5); close(still[1], 86.5);
});

test('the corrected background and supplied artwork remain byte-identical', () => {
  const expected = {
    'factory.png': '631d259023af3fc15265dd0113fc65b0f6b2cd12841286859aaf784625bca185',
    'factory-mobile.png': 'eca3b121d24dcd3b5bae2391f85753297ca23c76cf6cb5fca004e9f5d6e283cf',
    'fan-left.png': '6ef4b96bde1b95061784b4471fc2051ee1dbdddcaeb08f3bfa81cb62bb177876',
    'fan-right.png': '6aaac7f4b69fa5b79eba1e67510e101e8e2b4b48740589894e386b2072a45d5e',
    'clouds.png': 'be783a0112d4950a1ee7e124846dfaafa34315eb59d44bbc020af5ee4885b162',
  };
  for (const [file, hash] of Object.entries(expected)) {
    const data = readFileSync(new URL('../public/assets/home-scene/source/' + file, import.meta.url));
    assert.equal(createHash('sha256').update(data).digest('hex'), hash);
  }
});

test('the decorative scene follows viewport resizing, pauses while hidden and disconnects observers on navigation', () => {
  const slots = [], effects = []; let cursor = 0;
  const hooks = { ...React,
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useRef(initial) { const i = cursor++; return slots[i] ??= { current: initial }; },
    useLayoutEffect(callback) { effects.push(callback); }, useEffect(callback) { effects.push(callback); },
  };
  const document = Object.assign(new EventTarget(), { hidden: false });
  const media = Object.assign(new EventTarget(), { matches: true });
  const window = { matchMedia: () => media };
  let observer, resize;
  class ResizeObserver {
    constructor(callback) { resize = callback; observer = this; this.disconnected = false; }
    observe(element) { this.element = element; }
    disconnect() { this.disconnected = true; }
  }
  let Component;
  try { Component = moduleLoader({ react: hooks, './home-scene.css': {} }, { document, window, ResizeObserver })('../ui/src/components/HomeScene.tsx').HomeScene; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  assert.equal(typeof Component, 'function', 'The homepage needs a scoped decorative scene.');
  const render = () => { cursor = 0; return elements(Component()); };
  let nodes = render(), width = 390, height = 780;
  const root = nodes.find(node => node.props.id === 'home-scene');
  assert.equal(root.props['aria-hidden'], true);
  root.props.ref.current = { getBoundingClientRect: () => ({ width, height }) };
  const cleanup = effects.splice(0).map(run => run()).filter(Boolean);
  nodes = render(); effects.length = 0;
  assert.match(nodes.find(node => node.props.className === 'home-scene-plane').props.style.transform, /scale\(0\.480/);
  width = 320; resize(); nodes = render(); effects.length = 0;
  const firstCloudFrom = parseFloat(nodes.find(node => node.props.className === 'home-scene-cloud').props.style['--cloud-from-x']);
  width = 390; resize(); nodes = render(); effects.length = 0;
  const resizedCloudFrom = parseFloat(nodes.find(node => node.props.className === 'home-scene-cloud').props.style['--cloud-from-x']);
  assert.ok(resizedCloudFrom > firstCloudFrom, 'Cloud wrap bounds must follow width changes even when factory scale and translation stay fixed.');
  width = 1200; height = 800; media.matches = false; resize();
  nodes = render(); effects.length = 0;
  const transform = nodes.find(node => node.props.className === 'home-scene-plane').props.style.transform;
  assert.match(transform, /scale\(0\.699/);
  document.hidden = true; document.dispatchEvent(new Event('visibilitychange'));
  nodes = render(); effects.length = 0;
  assert.equal(nodes.find(node => node.props.id === 'home-scene').props['data-paused'], true);
  assert.ok(!nodes.some(node => ['button', 'input', 'a', 'video'].includes(node.type)), 'Decoration must not add controls or replace the background with video.');
  cleanup.forEach(run => run());
  assert.equal(observer.disconnected, true);
  const prior = slots.slice();
  document.hidden = false; document.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(slots, prior, 'A closed home page no longer responds to visibility events.');
});

function pngProfile(data) {
  for (let offset = 8; offset + 12 <= data.length;) {
    const length = data.readUInt32BE(offset);
    if (data.toString('ascii', offset + 4, offset + 8) === 'iCCP') {
      const chunk = data.subarray(offset + 8, offset + 8 + length);
      return inflateSync(chunk.subarray(chunk.indexOf(0) + 2));
    }
    offset += length + 12;
  }
  return null;
}

test('separated fan textures retain the original embedded color profiles', () => {
  for (const side of ['left', 'right']) {
    const original = pngProfile(readFileSync(new URL(`../public/assets/home-scene/source/fan-${side}.png`, import.meta.url)));
    assert.ok(original, 'Source fan color profile must be available.');
    for (const layer of ['cavity', 'rotor', 'fixed']) {
      const profile = pngProfile(readFileSync(new URL(`../public/assets/home-scene/fans/${side}-${layer}.png`, import.meta.url)));
      assert.ok(profile, `${side} ${layer} must preserve the original ICC profile.`);
      assert.deepEqual(profile, original);
    }
  }
});
