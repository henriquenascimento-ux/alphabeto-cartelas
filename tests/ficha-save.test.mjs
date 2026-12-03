import test from 'node:test';
import assert from 'node:assert/strict';
import { saveReferenceWithFolder, copySavedReferenceToFolder } from '../ui/src/utils/fichaSave.ts';

const savedEntries = [
  { id: 'sheet-1', referenceId: 'ref-1', code: '65.123A', placement: 'FRENTE', colors: [], updatedAt: '2026-10-20T12:00:00Z' },
  { id: 'sheet-2', referenceId: 'ref-1', code: '65.123A', placement: 'COSTAS', colors: [], updatedAt: '2026-10-20T12:00:00Z' },
];
const output = new Blob(['%!PS-Adobe-3.0\n%%EOF']);

function setup(overrides = {}) {
  const events = [];
  const handle = { name: 'Combinação Silk' };
  const options = {
    prepareFolder: async () => { events.push('permission'); return { handle }; },
    saveLibrary: async () => { events.push('library'); return savedEntries; },
    filenameFor: code => `${code}.ai`,
    exportAi: async entries => {
      events.push('export');
      assert.deepEqual(entries, savedEntries, 'exports all server-confirmed sheets, with their saved metadata');
      return output;
    },
    writeFolder: async (destination, filename, blob) => {
      events.push('write');
      assert.equal(destination, handle);
      assert.equal(filename, '65.123A.ai');
      assert.equal(blob, output);
    },
    ...overrides,
  };
  return { options, events };
}

test('permission precedes network work; both destinations get the confirmed complete reference', async () => {
  const { options, events } = setup();
  const result = await saveReferenceWithFolder(options);
  assert.deepEqual(events, ['permission', 'library', 'export', 'write']);
  assert.equal(result.copy.status, 'saved');
  assert.equal(result.copy.filename, '65.123A.ai');
  assert.deepEqual(result.entries, savedEntries);
});

test('a rejected library save never writes an unconfirmed reference to the shared folder', async () => {
  const { options, events } = setup({ saveLibrary: async () => { throw new Error('conflito de edição'); } });
  await assert.rejects(saveReferenceWithFolder(options), /conflito/);
  assert.deepEqual(events, ['permission']);
});

test('a canceled picker preserves the library save and reports an outstanding folder copy', async () => {
  const { options, events } = setup({ prepareFolder: async () => ({ reason: 'Pasta não selecionada.' }) });
  const result = await saveReferenceWithFolder(options);
  assert.deepEqual(events, ['library']);
  assert.deepEqual(result.entries, savedEntries);
  assert.equal(result.copy.status, 'pending');
  assert.match(result.copy.reason, /não selecionada/);
});

test('an unexpected permission failure also leaves library saving available', async () => {
  const { options, events } = setup({ prepareFolder: async () => { throw new Error('permissão indisponível'); } });
  const result = await saveReferenceWithFolder(options);
  assert.deepEqual(events, ['library']);
  assert.equal(result.copy.status, 'pending');
  assert.match(result.copy.reason, /permissão indisponível/);
});

test('an invalid Windows filename keeps the saved reference but never invokes a file write', async () => {
  const { options, events } = setup({ filenameFor: () => { throw new Error('Referência contém /'); } });
  const result = await saveReferenceWithFolder(options);
  assert.deepEqual(events, ['permission', 'library']);
  assert.equal(result.copy.status, 'pending');
  assert.match(result.copy.reason, /Referência/);
});

test('a failed export cannot report successful copying or overwrite an existing file', async () => {
  const { options, events } = setup({ exportAi: async () => { throw new Error('Imagem não carregada'); } });
  const result = await saveReferenceWithFolder(options);
  assert.deepEqual(events, ['permission', 'library']);
  assert.equal(result.copy.status, 'pending');
  assert.match(result.copy.reason, /Imagem/);
});

test('a failed share write preserves library success and can retry without another library mutation', async () => {
  let libraryWrites = 0;
  const { options } = setup({
    saveLibrary: async () => { libraryWrites++; return savedEntries; },
    writeFolder: async () => { throw new Error('Unidade Q indisponível'); },
  });
  const result = await saveReferenceWithFolder(options);
  assert.equal(result.copy.status, 'pending');
  assert.deepEqual(result.entries, savedEntries);
  const retry = await copySavedReferenceToFolder(savedEntries, { handle: { name: 'Combinação Silk' } }, {
    ...options, writeFolder: async (_handle, filename, blob) => {
      assert.equal(filename, '65.123A.ai');
      assert.equal(blob, output);
    },
  });
  assert.equal(retry.status, 'saved');
  assert.equal(libraryWrites, 1);
});
