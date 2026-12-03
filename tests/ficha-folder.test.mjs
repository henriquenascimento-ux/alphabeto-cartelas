import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const servicePath = '../ui/src/utils/fichaFolder.ts';
const hookPath = '../ui/src/hooks/useFichaFolder.ts';

function browser(overrides = {}) {
  const window = { isSecureContext: true, ...overrides };
  window.self = window;
  window.top ??= window;
  return window;
}

function directory({ permission = 'granted', requestedPermission = 'granted', writeError, closeError, abortError, createError } = {}) {
  const files = new Map([['REF.ai', 'previous contents']]);
  const events = [];
  const handle = {
    kind: 'directory', name: 'Combinação Silk',
    async queryPermission(options) { events.push(['query', options.mode]); return permission; },
    async requestPermission(options) { events.push(['request', options.mode]); return requestedPermission; },
    async getFileHandle(filename, options) {
      events.push(['file', filename, options.create]);
      return {
        async createWritable() {
          if (createError) throw createError;
          let pending;
          return {
            async write(blob) {
              if (writeError) throw writeError;
              pending = await blob.text();
              events.push(['written', pending]);
              assert.equal(files.get(filename), filename === 'REF.ai' ? 'previous contents' : undefined, 'writing must not publish bytes before close');
            },
            async close() {
              if (closeError) throw closeError;
              files.set(filename, pending);
              events.push(['closed']);
            },
            async abort() { events.push(['aborted']); if (abortError) throw abortError; },
          };
        },
      };
    },
  };
  return { handle, files, events };
}

// IndexedDB and the OS picker/writer are browser boundaries; the service and hook
// remain real. The fake commits mutations only on transaction completion.
function storage({ failOpen = false, abortWrite = false } = {}) {
  const records = new Map();
  let created = false;
  let closed = 0;
  return {
    records,
    get closed() { return closed; },
    indexedDB: {
      open() {
        if (failOpen) throw new DOMException('Storage disabled', 'SecurityError');
        const request = {};
        queueMicrotask(() => {
          const database = {
            objectStoreNames: { contains: () => created },
            createObjectStore() { created = true; },
            close() { closed++; },
            transaction(_store, mode) {
              const transaction = {};
              transaction.objectStore = () => {
                const run = (type, key, value) => {
                  const operation = {};
                  queueMicrotask(() => {
                    operation.result = type === 'get' ? records.get(key) : key;
                    operation.onsuccess?.();
                    queueMicrotask(() => {
                      if (abortWrite && mode === 'readwrite') {
                        transaction.error = new DOMException('Transaction rolled back', 'AbortError');
                        transaction.onabort?.();
                        return;
                      }
                      if (type === 'put') records.set(key, value);
                      if (type === 'delete') records.delete(key);
                      transaction.oncomplete?.();
                    });
                  });
                  return operation;
                };
                return { get: key => run('get', key), put: (value, key) => run('put', key, value), delete: key => run('delete', key) };
              };
              return transaction;
            },
          };
          request.result = database;
          if (!created) request.onupgradeneeded?.();
          request.onsuccess?.();
        });
        return request;
      },
    },
  };
}

function loadService(globals = {}) {
  return moduleLoader({}, { DOMException, ...globals })(servicePath);
}

function hookHarness(globals = {}) {
  const slots = [];
  const effects = [];
  const cleanups = [];
  let cursor = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useCallback(callback) { cursor++; return callback; },
    useEffect(callback) {
      const index = cursor++;
      if (!(index in slots)) { slots[index] = true; effects.push(callback); }
    },
  };
  const load = moduleLoader({ react }, { DOMException, ...globals });
  const { useFichaFolder } = load(hookPath);
  const HookProbe = () => { cursor = 0; return useFichaFolder(); };
  HookProbe();
  for (const effect of effects) cleanups.push(effect());
  return {
    render: HookProbe,
    service: load(servicePath),
    async ready() {
      for (let attempt = 0; attempt < 10; attempt++) {
        if (HookProbe().ready) return HookProbe();
        await new Promise(resolve => setImmediate(resolve));
      }
      assert.fail('folder restoration did not settle');
    },
    unmount() { cleanups.forEach(cleanup => cleanup?.()); },
  };
}

test('direct folder saving requires a secure top-level browser with the native picker', () => {
  const nativePicker = async () => directory().handle;
  const supported = loadService({ window: browser({ showDirectoryPicker: nativePicker }) }).getFichaFolderSupport();
  assert.equal(supported.supported, true);
  assert.equal(supported.reason, null);
  for (const window of [browser({ showDirectoryPicker: nativePicker, isSecureContext: false }), browser({ showDirectoryPicker: nativePicker, top: {} }), browser()]) {
    const result = loadService({ window }).getFichaFolderSupport();
    assert.equal(result.supported, false);
    assert.ok(result.reason.length > 0);
  }
  assert.equal(loadService().getFichaFolderSupport().supported, false);
});

test('selecting a folder invokes the native picker immediately with write access', async () => {
  const { handle } = directory();
  let options;
  const service = loadService({ window: browser({ showDirectoryPicker(value) { options = value; return Promise.resolve(handle); } }) });
  const result = service.selectFichaFolder();
  assert.equal(options.mode, 'readwrite', 'the picker must run in the original click stack');
  assert.equal(await result, handle);
  assert.equal(service.COMPANY_FICHA_FOLDER_PATH, 'Q:\\Mostruario\\Desenho\\ALPHABET\\Combinação Silk');
});

test('canceling the picker produces no directory, while a browser security failure is preserved', async () => {
  const cancelled = loadService({ window: browser({ showDirectoryPicker: async () => { throw new DOMException('Cancelled', 'AbortError'); } }) });
  assert.equal(await cancelled.selectFichaFolder(), null);
  const error = new DOMException('Activation missing', 'SecurityError');
  const blocked = loadService({ window: browser({ showDirectoryPicker: async () => { throw error; } }) });
  await assert.rejects(blocked.selectFichaFolder(), value => value === error);
});

test('permission preflight accepts an existing grant without showing another prompt', async () => {
  const { handle, events } = directory();
  assert.equal(await loadService().ensureFolderWriteAccess(handle), true);
  assert.deepEqual(events, [['query', 'readwrite']]);
});

test('permission preflight requests readwrite access when the stored grant has expired', async () => {
  const { handle, events } = directory({ permission: 'prompt' });
  assert.equal(await loadService().ensureFolderWriteAccess(handle), true);
  assert.deepEqual(events, [['query', 'readwrite'], ['request', 'readwrite']]);
});

test('denied access is reported without opening or modifying any file', async () => {
  for (const options of [{ permission: 'denied' }, { permission: 'prompt', requestedPermission: 'denied' }]) {
    const { handle, files, events } = directory(options);
    assert.equal(await loadService().ensureFolderWriteAccess(handle), false);
    assert.equal(files.get('REF.ai'), 'previous contents');
    assert.equal(events.some(([event]) => event === 'file'), false);
  }
});

test('a successful folder save publishes the complete Blob only after closing the writer', async () => {
  const { handle, files, events } = directory();
  await loadService().writeFichaToFolder(handle, 'REF.ai', new Blob(['new AI contents']));
  assert.equal(files.get('REF.ai'), 'new AI contents');
  assert.equal(events.at(-1)[0], 'closed');
  assert.equal(events.some(([event]) => event === 'aborted'), false);
});

test('invalid Windows leaf names are refused before any file is created', async () => {
  const { handle, files, events } = directory();
  const service = loadService();
  for (const filename of ['', '.', '..', '../REF.ai', 'sub\\REF.ai', 'Q:REF.ai', 'REF:stream.ai', 'REF?.ai', 'REF*.ai', 'REF|.ai', 'REF<.ai', 'REF>.ai', 'REF".ai', 'REF\u0000.ai', 'REF\n.ai', 'REF.ai ', 'REF.ai.', 'NUL.ai', 'con.ai', 'COM1.ai', 'LPT9.ai', 'COM¹.ai', 'LPT².ai']) {
    await assert.rejects(service.writeFichaToFolder(handle, filename, new Blob(['bad'])), /nome.*inválido/i, filename);
  }
  assert.equal(events.length, 0);
  assert.equal(files.get('REF.ai'), 'previous contents');
  await service.writeFichaToFolder(handle, 'Referência 001.ai', new Blob(['valid']));
  assert.equal(files.get('Referência 001.ai'), 'valid');
});

test('write and close failures abort the writer without replacing the old file', async () => {
  for (const phase of ['writeError', 'closeError']) {
    const error = new DOMException('Network share unavailable', 'NotReadableError');
    const { handle, files, events } = directory({ [phase]: error });
    await assert.rejects(loadService().writeFichaToFolder(handle, 'REF.ai', new Blob(['incomplete'])), value => value === error);
    assert.equal(files.get('REF.ai'), 'previous contents');
    assert.equal(events.at(-1)[0], 'aborted');
    assert.equal(events.some(([event]) => event === 'closed'), false);
  }
});

test('cleanup failures do not hide the original write failure', async () => {
  const original = new Error('Share disconnected');
  const { handle } = directory({ writeError: original, abortError: new Error('Already closed') });
  await assert.rejects(loadService().writeFichaToFolder(handle, 'REF.ai', new Blob(['data'])), value => value === original);
});

test('a failure to acquire a writer cannot report a successful save', async () => {
  const original = new DOMException('Permission revoked', 'NotAllowedError');
  const { handle, files } = directory({ createError: original });
  await assert.rejects(loadService().writeFichaToFolder(handle, 'REF.ai', new Blob(['data'])), value => value === original);
  assert.equal(files.get('REF.ai'), 'previous contents');
});

test('IndexedDB restores the directory handle itself and forgetting removes only that setting', async () => {
  const db = storage();
  const service = loadService({ indexedDB: db.indexedDB });
  const { handle, files } = directory();
  assert.equal(await service.readFichaFolderHandle(), null);
  await service.persistFichaFolderHandle(handle);
  assert.equal(await service.readFichaFolderHandle(), handle);
  await service.forgetFichaFolderHandle();
  assert.equal(await service.readFichaFolderHandle(), null);
  assert.equal(files.get('REF.ai'), 'previous contents');
  assert.equal(db.closed, 5);
});

test('an aborted IndexedDB transaction is a failed persistence even after its request succeeds', async () => {
  const db = storage({ abortWrite: true });
  const service = loadService({ indexedDB: db.indexedDB });
  await assert.rejects(service.persistFichaFolderHandle(directory().handle));
  assert.equal(await service.readFichaFolderHandle(), null);
});

test('the hook keeps a selected folder usable for this session when IndexedDB is unavailable', async t => {
  const db = storage({ failOpen: true });
  const { handle } = directory();
  const harness = hookHarness({ indexedDB: db.indexedDB, window: browser({ showDirectoryPicker: async () => handle }) });
  t.after(() => harness.unmount());
  const initial = await harness.ready();
  assert.ok(initial.warning);
  assert.equal(await initial.connect(), handle);
  assert.equal(harness.render().directoryName, 'Combinação Silk');
  assert.ok(harness.render().warning);
  assert.equal((await harness.render().prepare()).handle, handle);
});

test('restored handles are loaded before use and a later save reuses the chosen folder', async t => {
  const db = storage();
  const { handle } = directory({ permission: 'prompt' });
  await loadService({ indexedDB: db.indexedDB }).persistFichaFolderHandle(handle);
  let picks = 0;
  const harness = hookHarness({ indexedDB: db.indexedDB, window: browser({ showDirectoryPicker: async () => { picks++; return directory().handle; } }) });
  t.after(() => harness.unmount());
  const premature = await harness.render().prepare();
  assert.equal(premature.handle, undefined);
  assert.match(premature.reason, /aguarde/i);
  const ready = await harness.ready();
  assert.equal(ready.directoryName, handle.name);
  assert.equal((await ready.prepare()).handle, handle);
  assert.equal(picks, 0);
});

test('an unconfigured save opens the picker immediately and a cancellation remains pending', async t => {
  const db = storage();
  let picks = 0;
  const harness = hookHarness({ indexedDB: db.indexedDB, window: browser({ showDirectoryPicker: async () => { picks++; throw new DOMException('Cancelled', 'AbortError'); } }) });
  t.after(() => harness.unmount());
  const ready = await harness.ready();
  const preparation = ready.prepare();
  assert.equal(picks, 1, 'nothing asynchronous can run before the native picker');
  const result = await preparation;
  assert.equal(result.handle, undefined);
  assert.ok(result.reason);
  assert.equal(harness.render().directoryName, null);
});

test('the hook reports denied write access and forgetting clears the remembered folder', async t => {
  const db = storage();
  const { handle } = directory({ permission: 'denied' });
  await loadService({ indexedDB: db.indexedDB }).persistFichaFolderHandle(handle);
  const harness = hookHarness({ indexedDB: db.indexedDB, window: browser({ showDirectoryPicker: async () => handle }) });
  t.after(() => harness.unmount());
  const ready = await harness.ready();
  const result = await ready.prepare();
  assert.equal(result.handle, undefined);
  assert.match(result.reason, /permissão|permit/i);
  await harness.render().forget();
  assert.equal(harness.render().directoryName, null);
  assert.equal(await harness.service.readFichaFolderHandle(), null);
});
