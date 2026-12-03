import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const load = moduleLoader();
const { startIntroSequence } = load('../ui/src/utils/introSequence.ts');

function virtualClock() {
  let now = 0; let id = 0;
  const timers = new Map();
  return {
    schedule(callback, delay) { const key = ++id; timers.set(key, { at: now + delay, callback }); return key; },
    cancel(key) { timers.delete(key); },
    advance(delay) {
      const end = now + delay;
      for (;;) {
        const next = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at; timers.delete(next[0]); next[1].callback();
      }
      now = end;
    },
    get pending() { return timers.size; },
  };
}

test('opening fades after the brand reveal and releases the app at 2.45 seconds', () => {
  const clock = virtualClock(); const events = [];
  startIntroSequence(() => events.push('fade'), () => events.push('complete'), false, clock);
  clock.advance(2049); assert.deepEqual(events, []);
  clock.advance(1); assert.deepEqual(events, ['fade']);
  clock.advance(399); assert.deepEqual(events, ['fade']);
  clock.advance(1); assert.deepEqual(events, ['fade', 'complete']);
  assert.equal(clock.pending, 0);
});

test('reduced motion releases the app without the full animation delay', () => {
  const clock = virtualClock(); const events = [];
  startIntroSequence(() => events.push('fade'), () => events.push('complete'), true, clock);
  clock.advance(200); assert.deepEqual(events, ['fade']);
  clock.advance(149); assert.deepEqual(events, ['fade']);
  clock.advance(1); assert.deepEqual(events, ['fade', 'complete']);
});

test('repeated skips cancel the original timers and complete only once', () => {
  const clock = virtualClock(); const events = [];
  const sequence = startIntroSequence(() => events.push('fade'), () => events.push('complete'), false, clock);
  clock.advance(500); sequence.skip(); sequence.skip();
  assert.deepEqual(events, ['fade']); assert.equal(clock.pending, 1);
  clock.advance(179); assert.deepEqual(events, ['fade']);
  clock.advance(1); assert.deepEqual(events, ['fade', 'complete']);
  sequence.skip(); clock.advance(3000);
  assert.deepEqual(events, ['fade', 'complete']); assert.equal(clock.pending, 0);
});

test('unmounting cancels normal, reduced-motion and skipped openings', () => {
  for (const mode of ['normal', 'reduced', 'skipped']) {
    const clock = virtualClock(); const events = [];
    const sequence = startIntroSequence(() => events.push('fade'), () => events.push('complete'), mode === 'reduced', clock);
    if (mode === 'skipped') sequence.skip();
    const before = [...events];
    sequence.dispose(); clock.advance(5000); sequence.skip();
    assert.deepEqual(events, before, mode); assert.equal(clock.pending, 0, mode);
  }
});

test('the default browser timers release the app without an incompatible receiver', () => {
  // Window timers accept a global call, but reject an arbitrary object's `this`.
  // The earlier tests injected a Clock and never exercised this production path.
  for (const mode of ['normal', 'reduced', 'skipped', 'disposed']) {
    const clock = virtualClock(); const events = [];
    const browserLoad = moduleLoader({}, {
      setTimeout: function (callback, delay) {
        if (this !== undefined && this !== null) throw new TypeError('Illegal invocation');
        return clock.schedule(callback, delay);
      },
      clearTimeout: function (timer) {
        if (this !== undefined && this !== null) throw new TypeError('Illegal invocation');
        clock.cancel(timer);
      },
    });
    const { startIntroSequence: startBrowserIntro } = browserLoad('../ui/src/utils/introSequence.ts');
    const sequence = startBrowserIntro(() => events.push('fade'), () => events.push('complete'), mode === 'reduced');
    if (mode === 'skipped') sequence.skip();
    if (mode === 'disposed') sequence.dispose();
    clock.advance(3000);
    assert.deepEqual(events, mode === 'disposed' ? [] : ['fade', 'complete'], mode);
    assert.equal(clock.pending, 0, mode);
  }
});

test('opening presents the local brand and an accessible skip control', () => {
  const { AlphaCartelasIntro } = load('../ui/src/components/AlphaCartelasIntro.tsx');
  const html = renderToStaticMarkup(React.createElement(AlphaCartelasIntro, { onComplete() {} }));
  assert.match(html, /Abertura ALPHA CARTELAS/);
  assert.match(html, /<span>ALPHA<\/span><span>CARTELAS<\/span>/);
  assert.match(html, /Cartelas de Cores Alphabeto/);
  assert.match(html, /<button[^>]+aria-label="Pular abertura"/);
});
