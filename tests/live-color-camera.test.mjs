import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { moduleLoader, elements } from './fluxo-test-helpers.mjs';

let camera = {};
try { camera = moduleLoader()('../ui/src/utils/liveColorCamera.ts'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const required = name => { assert.equal(typeof camera[name], 'function', `Missing live camera behavior: ${name}`); return camera[name]; };
function track() {
  return Object.assign(new EventTarget(), { readyState: 'live', stop() { this.readyState = 'ended'; } });
}
function stream() {
  const videoTrack = track();
  return { videoTrack, getTracks: () => [videoTrack], getVideoTracks: () => [videoTrack] };
}
function video() { return { srcObject: null, play: async () => {}, pause() {} }; }
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }

// Removing the cover scaling would sample a different physical area from the visible reticle.
test('samples exactly the visible central square in landscape and cropped portrait video', () => {
  const rect = required('getCameraSampleRect');
  assert.deepEqual({ ...rect(640, 480, 320, 240) }, { x: 272, y: 192, width: 96, height: 96 });
  const portrait = rect(1920, 1080, 360, 640);
  assert.ok(Math.abs(portrait.width - 81) < 0.001);
  assert.ok(Math.abs(portrait.x - 919.5) < 0.001);
  assert.ok(Math.abs(portrait.y - 499.5) < 0.001);
  assert.equal(rect(0, 480, 320, 240), null);
  assert.equal(rect(640, 480, 0, 240), null);
});

test('filters pixel noise without including transparent pixels or inventing a color for an empty frame', () => {
  const sample = required('sampleCameraPixels');
  const pixels = new Uint8ClampedArray([
    100, 50, 20, 255, 102, 51, 22, 255, 99, 49, 19, 255,
    255, 255, 255, 255, 0, 0, 0, 255, 200, 0, 0, 0,
  ]);
  assert.deepEqual({ ...sample(pixels) }, { r: 100, g: 50, b: 20 });
  assert.equal(sample(new Uint8ClampedArray([0, 0, 0, 0])), null);
  assert.equal(sample(new Uint8ClampedArray()), null);
});

test('reads changing video frames rather than a captured photograph', () => {
  const read = required('readCameraColor');
  const source = { readyState: 2, videoWidth: 640, videoHeight: 480, getBoundingClientRect: () => ({ width: 320, height: 240 }) };
  let color = [230, 20, 40, 255];
  const canvas = { width: 0, height: 0, getContext: () => ({ drawImage(...args) { assert.deepEqual(args, [source, 272, 192, 96, 96, 0, 0, 9, 9]); }, getImageData: () => ({ data: new Uint8ClampedArray(color) }) }) };
  assert.deepEqual({ ...read(source, canvas) }, { r: 230, g: 20, b: 40 });
  color = [20, 50, 240, 255];
  assert.deepEqual({ ...read(source, canvas) }, { r: 20, g: 50, b: 240 });
  assert.equal(read({ ...source, readyState: 0 }, canvas), null);
});

test('requests video only, prefers the rear camera, and releases it when stopped', async () => {
  const create = required('createCameraSession');
  const media = stream(), target = video(), states = [];
  let constraints;
  const session = create({ video: target, mediaDevices: { getUserMedia: async value => { constraints = value; return media; } }, onState: state => states.push(state) });
  await session.start('environment');
  assert.equal(constraints.audio, false);
  assert.equal(constraints.video.facingMode.ideal, 'environment');
  assert.equal(target.srcObject, media);
  assert.equal(states.at(-1).status, 'live');
  session.stop();
  assert.equal(media.videoTrack.readyState, 'ended');
  assert.equal(target.srcObject, null);
  assert.equal(states.at(-1).status, 'idle');
});

test('late permission after closing releases the camera without reviving the panel', async () => {
  const create = required('createCameraSession');
  const pending = deferred(), media = stream(), target = video(), states = [];
  const session = create({ video: target, mediaDevices: { getUserMedia: () => pending.promise }, onState: value => states.push(value) });
  const starting = session.start('environment');
  session.dispose();
  pending.resolve(media);
  await starting;
  assert.equal(media.videoTrack.readyState, 'ended');
  assert.equal(target.srcObject, null);
  assert.ok(!states.some(state => state.status === 'live'));
});

test('the newest camera request wins even when older permission resolves later', async () => {
  const create = required('createCameraSession');
  const old = deferred(), fresh = stream(), late = stream(), target = video();
  let requests = 0;
  const session = create({ video: target, mediaDevices: { getUserMedia: () => ++requests === 1 ? old.promise : Promise.resolve(fresh) }, onState() {} });
  const first = session.start('environment');
  await session.start('user');
  old.resolve(late);
  await first;
  assert.equal(late.videoTrack.readyState, 'ended');
  assert.equal(fresh.videoTrack.readyState, 'live');
  assert.equal(target.srcObject, fresh);
  session.dispose();
});

test('switching cameras releases the current stream before requesting the next', async () => {
  const create = required('createCameraSession');
  const first = stream(), second = stream(), target = video();
  let calls = 0;
  const session = create({ video: target, mediaDevices: { getUserMedia: async () => { if (++calls === 1) return first; assert.equal(first.videoTrack.readyState, 'ended'); return second; } }, onState() {} });
  await session.start('environment');
  await session.start('user');
  assert.equal(target.srcObject, second);
  session.dispose();
});

test('permission, missing hardware and unavailable browser errors give actionable messages', async () => {
  const create = required('createCameraSession');
  for (const [name, expected] of [['NotAllowedError', /autorize|permita/i], ['NotFoundError', /nenhuma câmera/i], ['NotReadableError', /uso|ocupada/i]]) {
    const states = [];
    const session = create({ video: video(), mediaDevices: { getUserMedia: async () => { throw Object.assign(new Error(), { name }); } }, onState: value => states.push(value) });
    await session.start('environment');
    assert.equal(states.at(-1).status, 'error');
    assert.match(states.at(-1).error, expected);
    session.dispose();
  }
  const states = [];
  const session = create({ video: video(), mediaDevices: undefined, onState: value => states.push(value) });
  await session.start('environment');
  assert.equal(states.at(-1).status, 'error');
  assert.match(states.at(-1).error, /navegador/i);
});

test('failed video playback and disconnected cameras release every track', async () => {
  const create = required('createCameraSession');
  const media = stream(), target = video(), states = [];
  target.play = async () => { throw new Error('Playback failed'); };
  const session = create({ video: target, mediaDevices: { getUserMedia: async () => media }, onState: value => states.push(value) });
  await session.start('environment');
  assert.equal(media.videoTrack.readyState, 'ended');
  assert.equal(target.srcObject, null);
  assert.equal(states.at(-1).status, 'error');
  const disconnected = stream(), other = video();
  const live = create({ video: other, mediaDevices: { getUserMedia: async () => disconnected }, onState: value => states.push(value) });
  await live.start('environment');
  disconnected.videoTrack.dispatchEvent(new Event('ended'));
  assert.equal(disconnected.videoTrack.readyState, 'ended');
  assert.equal(other.srcObject, null);
  assert.equal(states.at(-1).status, 'error');
  live.dispose();
});

function componentHarness(path, name, props, overrides = {}, globals = {}) {
  const slots = [], pending = [];
  let cursor = 0;
  const hooks = {
    ...React,
    useState(initial) { const index = cursor++; if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial; return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }]; },
    useRef(initial) { const index = cursor++; return slots[index] ??= { current: initial }; },
    useMemo(factory) { return factory(); },
    useCallback(callback) { return callback; },
    useEffect(effect, deps) { const index = cursor++; const old = slots[index]; if (!old || !deps || deps.some((value, i) => value !== old.deps?.[i])) { slots[index] = { deps, cleanup: old?.cleanup }; pending.push(() => { slots[index].cleanup?.(); slots[index].cleanup = effect(); }); } },
  };
  let Component;
  try { Component = moduleLoader({ react: hooks, ...overrides }, globals)(path)[name]; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  assert.equal(typeof Component, 'function', `Missing camera interface: ${name}`);
  return {
    render(next = props) { props = next; cursor = 0; return elements(Component(props)); },
    flush() { pending.splice(0).forEach(run => run()); },
    dispose() { slots.forEach(slot => slot?.cleanup?.()); },
  };
}
const textOf = nodes => nodes.flatMap(node => [node.props?.children].flat(Infinity).filter(value => typeof value === 'string' || typeof value === 'number')).join(' ');
const palette = { id: 'test', title: 'Verão 26/27', items: [['Vermelho', '18-1664', '#FF0000']] };

test('live panel updates the catalog match from video and stops sampling when the page is hidden', async () => {
  const { buildCatalogEntries } = moduleLoader()('../ui/src/utils/colorUtils.ts');
  const media = stream(), target = Object.assign(video(), { readyState: 2, videoWidth: 640, videoHeight: 480, getBoundingClientRect: () => ({ width: 320, height: 240 }) });
  const canvas = { width: 9, height: 9, getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 255]) }) }) };
  const document = Object.assign(new EventTarget(), { hidden: false });
  const intervals = new Map(); let intervalId = 0, requested = 0;
  const added = [], props = { active: true, catalog: buildCatalogEntries([palette]), activePrinterName: 'Cores Digitais', onAddColor: rgb => added.push(rgb) };
  const harness = componentHarness('../ui/src/components/LiveColorCamera.tsx', 'LiveColorCamera', props, {}, {
    navigator: { mediaDevices: { getUserMedia: async () => { requested++; return media; } } }, document,
    window: new EventTarget(), setInterval: callback => { intervals.set(++intervalId, callback); return intervalId; }, clearInterval: id => intervals.delete(id),
  });
  let nodes = harness.render();
  nodes.find(node => node.type === 'video').props.ref.current = target;
  nodes.find(node => node.type === 'canvas').props.ref.current = canvas;
  harness.flush();
  await new Promise(setImmediate);
  nodes = harness.render(); harness.flush(); nodes = harness.render();
  assert.equal(requested, 1);
  assert.match(textOf(nodes), /18-1664/);
  assert.match(textOf(nodes), /Vermelho/);
  assert.match(textOf(nodes), /#FF0000/);
  nodes.find(node => node.props.id === 'camera-add-color-btn').props.onClick();
  assert.deepEqual(JSON.parse(JSON.stringify(added)), [{ r: 255, g: 0, b: 0 }]);
  const changed = { ...props, catalog: buildCatalogEntries([{ ...palette, items: [['Rubi', '18-1651', '#FF0000']] }]) };
  harness.render(changed); harness.flush(); nodes = harness.render();
  assert.match(textOf(nodes), /18-1651/);
  assert.ok(!textOf(nodes).includes('18-1664'));
  harness.render({ ...props, catalog: [] }); harness.flush(); nodes = harness.render();
  assert.equal(nodes.find(node => node.props.id === 'camera-add-color-btn').props.disabled, true);
  assert.match(textOf(nodes), /Nenhuma cor cadastrada/);
  document.hidden = true; document.dispatchEvent(new Event('visibilitychange'));
  nodes = harness.render(); harness.flush();
  assert.equal(media.videoTrack.readyState, 'ended');
  assert.equal(target.srcObject, null);
  assert.equal(intervals.size, 0);
  assert.ok(nodes.find(node => node.props.id === 'camera-start-btn'));
  harness.dispose();
});

test('identifier camera mode adds a matching color to its existing list and sends no old image', async () => {
  const sent = [];
  const props = { palettes: [palette], printerOverrides: {}, activePrinterName: 'Cores Digitais', activePrinterId: 'cores-digitais', onSendToFicha: (...values) => sent.push(values), onShowToast() {} };
  const harness = componentHarness('../ui/src/components/ColorIdentifierView.tsx', 'ColorIdentifierView', props, {
    './LiveColorCamera': { LiveColorCamera: cameraProps => React.createElement('camera-panel', cameraProps) },
    '../utils/identifierImage': { isPsdFile: () => false, isIdentifierImageFile: () => true, readIdentifierImage: async () => ({ src: 'data:image/png;base64,previous', isPsd: false, format: null, spotColors: [] }) },
  }, { window: new EventTarget(), setTimeout, clearTimeout });
  let nodes = harness.render();
  const input = nodes.find(node => node.type === 'input' && node.props.type === 'file');
  input.props.onChange({ target: { files: [new File(['test'], 'previous.png')], value: 'previous.png' } });
  await new Promise(setImmediate);
  nodes = harness.render();
  assert.ok(nodes.find(node => node.type === 'canvas'), 'The prior uploaded image remains available.');
  const toggle = nodes.find(node => node.props.id === 'toggle-live-camera-btn');
  assert.ok(toggle, 'The existing identifier needs a live camera entry point.');
  toggle.props.onClick(); nodes = harness.render();
  const panel = nodes.find(node => node.type === 'camera-panel');
  assert.equal(panel.props.active, true);
  panel.props.onAddColor({ r: 255, g: 0, b: 0 }); nodes = harness.render();
  assert.match(textOf(nodes), /18-1664/);
  nodes.find(node => node.props.id === 'toggle-live-camera-btn').props.onClick(); nodes = harness.render();
  assert.equal(nodes.find(node => node.type === 'camera-panel').props.active, false);
  assert.ok(nodes.find(node => node.type === 'canvas'), 'Switching back keeps the uploaded image canvas.');
  nodes.find(node => node.props.id === 'send-to-ficha-btn').props.onClick();
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0][0].reference, '18-1664');
  assert.equal(sent[0][1], null, 'A previous uploaded image must not represent a live camera reading.');
  harness.dispose();
});

const profilePalette = { id: 'profile-test', title: 'Verão 26/27', items: [
  ['Vermelho digital', 'TEST-A', '#FF0000', 'none', '', '#0000FF'],
  ['Vermelho real', 'TEST-B', '#0000FF', 'none', '', '#FF0000'],
] };

test('live camera always matches and adds Cores Reais, independently of the selected site profile', () => {
  const sent = [];
  const props = { palettes: [profilePalette], printerOverrides: { 'profile-test:0': '#FF0000', 'profile-test:1': '#0000FF' },
    realPrinterOverrides: { 'profile-test:0': '#00FF00', 'profile-test:1': '#F01010' },
    activePrinterName: 'Cores Digitais', activePrinterId: 'cores-digitais', onSendToFicha: (...args) => sent.push(args), onShowToast() {} };
  const harness = componentHarness('../ui/src/components/ColorIdentifierView.tsx', 'ColorIdentifierView', props, {
    './LiveColorCamera': { LiveColorCamera: cameraProps => React.createElement('camera-panel', cameraProps) },
  }, { window: new EventTarget(), setTimeout, clearTimeout });
  let nodes = harness.render();
  assert.match(textOf(nodes), /Cores Digitais/);
  nodes.find(node => node.props.id === 'toggle-live-camera-btn').props.onClick();
  nodes = harness.render();
  let panel = nodes.find(node => node.type === 'camera-panel');
  assert.equal(panel.props.activePrinterName, 'Cores Reais');
  assert.equal(panel.props.catalog.find(color => color.reference === 'TEST-A').hex, '#00FF00');
  assert.equal(panel.props.catalog.find(color => color.reference === 'TEST-B').hex, '#F01010');
  assert.match(textOf(nodes), /Cores Reais/);
  assert.doesNotMatch(textOf(nodes), /Cores Digitais/);

  const changed = { ...props, activePrinterName: 'Impressora personalizada', activePrinterId: 'custom',
    printerOverrides: { 'profile-test:0': '#FFFF00', 'profile-test:1': '#00FFFF' } };
  nodes = harness.render(changed);
  panel = nodes.find(node => node.type === 'camera-panel');
  assert.equal(panel.props.activePrinterName, 'Cores Reais');
  assert.equal(panel.props.catalog.find(color => color.reference === 'TEST-B').hex, '#F01010');
  panel.props.onAddColor({ r: 255, g: 0, b: 0 }); nodes = harness.render();
  assert.match(textOf(nodes), /Vermelho real/);
  nodes.find(node => node.props.id === 'send-to-ficha-btn').props.onClick();
  assert.equal(sent[0][0][0].reference, 'TEST-B');
  assert.equal(sent[0][0][0].hex, '#F01010');
  nodes.find(node => node.props.id === 'toggle-live-camera-btn').props.onClick(); nodes = harness.render();
  assert.match(textOf(nodes), /Impressora personalizada/);
  assert.equal(nodes.find(node => node.type === 'camera-panel').props.active, false);
  assert.equal(changed.activePrinterId, 'custom');
  harness.dispose();
});

test('opening a PSD from camera mode keeps image identification on the selected digital profile', async () => {
  const sent = [];
  const props = { palettes: [profilePalette], printerOverrides: {}, realPrinterOverrides: { 'profile-test:1': '#F01010' },
    activePrinterName: 'Cores Digitais', activePrinterId: 'cores-digitais', onSendToFicha: (...args) => sent.push(args), onShowToast() {} };
  const harness = componentHarness('../ui/src/components/ColorIdentifierView.tsx', 'ColorIdentifierView', props, {
    './LiveColorCamera': { LiveColorCamera: cameraProps => React.createElement('camera-panel', cameraProps) },
    '../utils/identifierImage': { isPsdFile: () => true, isIdentifierImageFile: () => true,
      readIdentifierImage: async () => ({ src: 'data:image/png;base64,psd', isPsd: true, format: 'PSD', spotColors: [{ name: 'Canal vermelho', hex: '#FF0000' }] }) },
  }, { window: new EventTarget(), setTimeout, clearTimeout });
  let nodes = harness.render();
  nodes.find(node => node.props.id === 'toggle-live-camera-btn').props.onClick(); nodes = harness.render();
  const input = nodes.find(node => node.type === 'input' && node.props.type === 'file');
  input.props.onChange({ target: { files: [new File(['test'], 'print.psd')], value: 'print.psd' } });
  await new Promise(setImmediate); nodes = harness.render();
  assert.equal(nodes.find(node => node.type === 'camera-panel').props.active, false);
  assert.match(textOf(nodes), /Cores Digitais/);
  assert.match(textOf(nodes), /Vermelho digital/);
  nodes.find(node => node.props.id === 'send-to-ficha-btn').props.onClick();
  assert.equal(sent[0][0][0].reference, 'TEST-A');
  assert.equal(sent[0][0][0].hex, '#FF0000');
  assert.equal(sent[0][1], 'data:image/png;base64,psd');
  harness.dispose();
});
