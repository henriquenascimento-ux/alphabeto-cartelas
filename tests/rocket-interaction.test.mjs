import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../ui/src/utils/rocketInteraction.ts', import.meta.url), 'utf8').catch(error => {
  if (error.code === 'ENOENT') return '';
  throw error;
});
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const awaitImport = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const { createRocketFollower } = awaitImport;
const bounds = { left: 0, top: 0, width: 800, height: 600 };
const size = { x: 50, y: 40 };
const base = { x: 100, y: 100 };

function follower() {
  assert.equal(typeof createRocketFollower, 'function', 'The rocket must respond to pointer interaction.');
  return createRocketFollower();
}

test('follows the mouse smoothly, then rejoins the still moving automatic route after inactivity', () => {
  const flight = follower();
  flight.moveMouse({ x: 500, y: 300 }, 0);
  const first = flight.step(base, bounds, size, 16);
  assert.ok(first.x > 0 && first.x < 400, 'Movement should start without teleporting.');
  let result;
  for (let now = 32; now <= 1000; now += 16) result = flight.step(base, bounds, size, now);
  assert.ok(result.x > 390 && result.y > 190, 'The character reaches the mouse.');
  for (let now = 1016; now < 6000; now += 16) result = flight.step({ x: 100 + now / 100, y: 100 }, bounds, size, now);
  assert.equal(result.x, 0);
  assert.equal(result.y, 0);
  assert.equal(result.interacting, false, 'The original automatic route resumes exactly.');
});

test('touch dragging preserves the grab position, holds while the finger rests, and returns when released', () => {
  const flight = follower();
  flight.startDrag({ x: 110, y: 90 }, base);
  flight.moveDrag({ x: 610, y: 390 });
  let result;
  for (let now = 16; now < 5000; now += 16) result = flight.step(base, bounds, size, now);
  assert.ok(Math.abs(result.x - 500) < 0.1);
  assert.ok(Math.abs(result.y - 300) < 0.1);
  assert.equal(result.interacting, true, 'A stationary held finger must keep control.');
  flight.release();
  const returning = flight.step(base, bounds, size, 5008);
  assert.ok(returning.x > 0 && returning.x < result.x, 'Release returns smoothly.');
  for (let now = 5024; now < 10000; now += 16) result = flight.step(base, bounds, size, now);
  assert.equal(result.interacting, false);
  assert.equal(result.x, 0);
});

test('keeps a controlled rocket visible at the edges and turns horizontally without changing its vertical orientation', () => {
  const flight = follower();
  flight.startDrag(base, base);
  flight.moveDrag({ x: -1000, y: 2000 });
  let result;
  for (let now = 16; now < 2000; now += 16) result = flight.step(base, bounds, size, now);
  assert.ok(Math.abs(base.x + result.x - 50) < 0.1);
  assert.ok(Math.abs(base.y + result.y - 560) < 0.1);
  assert.equal(result.facing, -1);
  flight.moveDrag({ x: 2000, y: -1000 });
  for (let now = 2000; now < 4000; now += 16) result = flight.step(base, bounds, size, now);
  assert.ok(Math.abs(base.x + result.x - 750) < 0.1);
  assert.ok(Math.abs(base.y + result.y - 40) < 0.1);
  assert.equal(result.facing, 1);
});

test('touch event wiring grabs only the character, preserves controls and mouse clicks, and releases capture', () => {
  const originalWindow = globalThis.window;
  const host = new EventTarget();
  const queuedFrames = new Map();
  let nextFrame = 1;
  host.matchMedia = () => Object.assign(new EventTarget(), { matches: false });
  host.requestAnimationFrame = callback => { const id = nextFrame++; queuedFrames.set(id, callback); return id; };
  host.cancelAnimationFrame = id => queuedFrames.delete(id);
  globalThis.window = host;
  const rect = { left: 100, right: 200, top: 100, bottom: 180, width: 100, height: 80 };
  const rocket = Object.assign(new EventTarget(), {
    style: { transform: '', setProperty() {} }, dataset: {},
    getBoundingClientRect: () => rect,
    captured: null,
    setPointerCapture(id) { this.captured = id; },
    hasPointerCapture(id) { return this.captured === id; },
    releasePointerCapture() { this.captured = null; },
  });
  const layer = { getBoundingClientRect: () => ({ ...bounds, right: 800, bottom: 600 }) };
  const route = { getBoundingClientRect: () => rect };
  const { attachRocketInteraction } = awaitImport;
  const cleanup = attachRocketInteraction(layer, route, rocket);
  const send = (type, values = {}) => {
    const event = new Event(type, { cancelable: true });
    for (const [key, value] of Object.entries(values)) Object.defineProperty(event, key, { value });
    host.dispatchEvent(event);
    return event;
  };
  const down = { pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0, clientX: 150, clientY: 140 };
  try {
    assert.equal(send('pointerdown', { ...down, pointerType: 'mouse' }).defaultPrevented, false);
    assert.equal(send('pointerdown', { ...down, clientX: 400 }).defaultPrevented, false);
    assert.equal(send('pointerdown', { ...down, target: { closest: () => ({ tagName: 'INPUT' }) } }).defaultPrevented, false);
    assert.equal(send('touchstart').defaultPrevented, false, 'Normal page touches still work.');
    assert.equal(send('pointerdown', down).defaultPrevented, true, 'A finger on the character starts dragging.');
    assert.equal(rocket.captured, 1);
    assert.equal(send('touchstart').defaultPrevented, true, 'The accepted drag suppresses native scrolling.');
    send('pointercancel', { pointerId: 1 });
    assert.equal(rocket.captured, null);
    assert.equal(send('touchstart').defaultPrevented, false);
  } finally {
    cleanup();
    assert.equal(queuedFrames.size, 0, 'Unmount cancels the animation frame.');
    globalThis.window = originalWindow;
  }
});
