import assert from 'node:assert/strict';
import test from 'node:test';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const { shareSwatchFile, whatsappSwatchLink } = moduleLoader()('../ui/src/utils/swatchShare.ts');
const file = new File(['png-data'], 'Galaxia.png', { type: 'image/png' });
const text = 'Galáxia · 19-3952 · #345084\nCartela Verão 27/28 · Cores Digitais';

test('native sharing receives the exact prepared PNG during the click activation', async () => {
  let shared;
  const pending = shareSwatchFile(file, text, {
    canShare: data => data.files[0] === file,
    share: data => { shared = data; return Promise.resolve(); },
  });
  assert.equal(shared.files[0], file);
  assert.equal(shared.text, text);
  assert.equal(shared.title, 'Cartão de cor Alphabeto');
  assert.equal(shared.url, undefined);
  assert.equal(await pending, 'shared');
});

test('unsupported or denied sharing offers the manual PNG path', async () => {
  for (const api of [
    {},
    { share() { throw new Error('should not be called'); } },
    { canShare: () => false, share() { throw new Error('should not be called'); } },
    { canShare() { throw new Error('unsupported'); }, share() {} },
    { canShare: () => true, share: () => Promise.reject({ name: 'NotAllowedError' }) },
  ]) assert.equal(await shareSwatchFile(file, text, api), 'manual');
});

test('cancelling the native chooser does not trigger a manual download', async () => {
  assert.equal(await shareSwatchFile(file, text, {
    canShare: () => true, share: () => Promise.reject({ name: 'AbortError' }),
  }), 'cancelled');
});

test('manual WhatsApp link safely preserves color metadata', () => {
  const url = new URL(whatsappSwatchLink(text));
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.searchParams.get('text'), text);
  assert.equal(url.hash, '');
});
