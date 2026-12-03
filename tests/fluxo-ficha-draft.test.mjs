import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduleLoader } from './fluxo-test-helpers.mjs';

let opened = 0;
const load = moduleLoader({}, { indexedDB: { open() { opened++; throw new Error('Storage must not open for invalid projects'); } } });
const model = load('../ui/src/utils/fluxoFicha.ts');
const draft = load('../ui/src/utils/fluxoFichaDraft.ts');
test('an invalid in-progress project cannot replace the last recoverable browser draft', async () => {
  const p = model.createFluxoFicha(); p.fields.sizes = Array.from({ length: 25 }, (_, i) => i).join('-');
  await assert.rejects(draft.writeFluxoDraft({ project: p, id: 'fluxo-test', updatedAt: null, dirty: true }));
  assert.equal(opened, 0);
});
