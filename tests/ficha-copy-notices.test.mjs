import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moduleLoader } from './fluxo-test-helpers.mjs';

function sharedStorage() {
  const values = new Map();
  return {
    values,
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); },
  };
}

function sheets(referenceId = 'reference-a', version = '2026-10-20T12:00:00.000Z') {
  return [
    { id: `${referenceId}-front`, referenceId, code: referenceId, updatedAt: version, colors: [] },
    { id: `${referenceId}-back`, referenceId, code: referenceId, updatedAt: version, colors: [] },
  ];
}

function harness(storage = sharedStorage()) {
  const api = moduleLoader()('../ui/src/utils/fichaCopyNotices.ts');
  return { ...api, storage, create: () => api.createFichaCopyNoticeStore(() => storage) };
}

const saved = { status: 'saved', filename: 'REF.ai' };

test('two tabs independently persist pending references without replacing the other queue', () => {
  const { create, storage } = harness();
  const first = create();
  const second = create();
  first.restore(); second.restore();
  first.begin('reference-a', 'A', sheets('reference-a'));
  second.begin('reference-b', 'B', sheets('reference-b'));
  const reopened = create();
  reopened.restore();
  assert.deepEqual(Object.keys(reopened.getSnapshot()).sort(), ['reference-a', 'reference-b']);
  assert.equal(storage.length, 2);
  assert.equal(reopened.ref.current['reference-a'].copy.status, 'pending');
  assert.equal(reopened.ref.current['reference-b'].copy.status, 'pending');
});

test('storage notifications update a subscribed tab and remove only the affected reference', () => {
  const { create, fichaCopyStorageKey } = harness();
  const first = create();
  const second = create();
  let notifications = 0;
  const unsubscribe = second.subscribe(() => notifications++);
  const a = first.begin('reference-a', 'A', sheets('reference-a'));
  second.refreshStorage(fichaCopyStorageKey('reference-a'));
  const b = second.begin('reference-b', 'B', sheets('reference-b'));
  first.remove('reference-a', a.token);
  second.refreshStorage(fichaCopyStorageKey('reference-a'));
  assert.equal(second.ref.current['reference-a'], undefined);
  assert.equal(second.ref.current['reference-b'].token, b.token);
  assert.ok(notifications >= 3);
  unsubscribe();
  const before = notifications;
  first.begin('reference-c', 'C', sheets('reference-c'));
  second.refreshStorage(fichaCopyStorageKey('reference-c'));
  assert.equal(notifications, before);
});

test('an older completion cannot clear a newer pending copy even before its storage event arrives', () => {
  const { create, storage, fichaCopyStorageKey } = harness();
  const first = create();
  const second = create();
  const older = first.begin('reference-a', 'A', sheets());
  const latestSheets = sheets('reference-a', '2026-10-20T12:01:00.000Z');
  const newer = second.begin('reference-a', 'A', latestSheets);
  const before = storage.getItem(fichaCopyStorageKey('reference-a'));
  assert.equal(first.isCurrent(older), false, 'a stale export must fail its pre-write guard');
  const completion = first.finish(older, saved);
  assert.equal(completion.token, newer.token);
  assert.equal(completion.copy.status, 'pending');
  assert.equal(storage.getItem(fichaCopyStorageKey('reference-a')), before);
});

test('conditional removal cannot erase a pending notice created after the caller read a saved one', () => {
  const { create } = harness();
  const first = create();
  const second = create();
  const earlier = first.begin('reference-a', 'A', sheets());
  first.finish(earlier, saved);
  const newer = second.begin('reference-a', 'A', sheets('reference-a', '2026-10-20T12:01:00.000Z'));
  first.clearCompleted();
  assert.equal(first.ref.current['reference-a'].token, newer.token);
  assert.equal(first.ref.current['reference-a'].copy.status, 'pending');
  assert.equal(first.remove('reference-a', earlier.token), false);
});

test('a delayed storage event reads the current record rather than resurrecting an older version', () => {
  const { create, fichaCopyStorageKey } = harness();
  const first = create();
  const second = create();
  first.begin('reference-a', 'A', sheets());
  const newer = second.begin('reference-a', 'A', sheets('reference-a', '2026-10-20T12:01:00.000Z'));
  second.finish(newer, saved);
  second.refreshStorage(fichaCopyStorageKey('reference-a'));
  assert.equal(second.ref.current['reference-a'].token, newer.token);
  assert.equal(second.ref.current['reference-a'].copy.status, 'saved');
});

test('an accepted library update invalidates a saved copy and survives reopening the browser', () => {
  const { create, fichaCopyFingerprint } = harness();
  const store = create();
  const ticket = store.begin('reference-a', 'A', sheets());
  store.finish(ticket, saved);
  const changed = sheets('reference-a', '2026-10-20T12:02:00.000Z');
  store.reconcile(changed);
  const notice = store.ref.current['reference-a'];
  assert.equal(notice.copy.status, 'pending');
  assert.match(notice.copy.reason, /alterad|atual/i);
  assert.equal(notice.sourceFingerprint, fichaCopyFingerprint(changed));
  assert.notEqual(notice.token, ticket.token, 'a refresh must invalidate an export already in flight');
  const reopened = create();
  reopened.restore();
  assert.equal(reopened.ref.current['reference-a'].copy.status, 'pending');
});

test('group membership changes invalidate a copy even when remaining timestamps are unchanged', () => {
  for (const change of [source => source.slice(0, 1), source => [...source, { ...source[0], id: 'added-sleeve' }]]) {
    const { create } = harness();
    const store = create();
    const original = sheets();
    const ticket = store.begin('reference-a', 'A', original);
    store.finish(ticket, saved);
    store.reconcile(change(original));
    assert.equal(store.ref.current['reference-a'].copy.status, 'pending');
    assert.equal(store.isCurrent(ticket), false);
  }
});

test('reordering identical sheets retains the successful fingerprint and stable snapshot', () => {
  const { create, fichaCopyFingerprint } = harness();
  const store = create();
  const original = sheets();
  const ticket = store.begin('reference-a', 'A', original);
  store.finish(ticket, saved);
  const before = store.getSnapshot();
  store.reconcile([...original].reverse());
  assert.equal(store.getSnapshot(), before);
  assert.equal(store.getSnapshot(), store.getSnapshot(), 'React snapshots must be cached until a change');
  assert.equal(fichaCopyFingerprint(original), fichaCopyFingerprint([...original].reverse()));
  assert.equal(store.ref.current['reference-a'].copy.status, 'saved');
});

test('a successful source fingerprint is restored and a deleted reference is removed conditionally', () => {
  const { create, fichaCopyFingerprint } = harness();
  const original = create();
  const ticket = original.begin('reference-a', 'A', sheets());
  original.finish(ticket, saved);
  const reopened = create();
  reopened.restore();
  assert.equal(reopened.ref.current['reference-a'].sourceFingerprint, fichaCopyFingerprint(sheets()));
  assert.equal(reopened.ref.current['reference-a'].copy.status, 'saved');
  reopened.reconcile([]);
  assert.equal(reopened.ref.current['reference-a'], undefined);
  assert.equal(original.finish(ticket, saved), null, 'late writes cannot recreate a deleted notice');
});

test('a stale write that closes after a newer success exposes uncertainty instead of claiming the file is current', () => {
  const { create } = harness();
  const first = create();
  const second = create();
  const old = first.begin('reference-a', 'A', sheets());
  const newer = second.begin('reference-a', 'A', sheets('reference-a', '2026-10-20T12:03:00.000Z'));
  second.finish(newer, saved);
  const result = first.finish(old, saved);
  assert.equal(result.copy.status, 'pending');
  assert.match(result.copy.reason, /durante|atual/i);
});

test('a stale failure does not downgrade a newer successful copy', () => {
  const { create } = harness();
  const first = create();
  const second = create();
  const old = first.begin('reference-a', 'A', sheets());
  const newer = second.begin('reference-a', 'A', sheets('reference-a', '2026-10-20T12:03:00.000Z'));
  second.finish(newer, saved);
  const result = first.finish(old, { status: 'pending', reason: 'Old export failed before writing' });
  assert.equal(result.copy.status, 'saved');
  assert.equal(result.token, newer.token);
});

test('old pending arrays migrate without overwriting a newer per-reference record', () => {
  const { create, storage, LEGACY_FICHA_COPIES_KEY } = harness();
  const store = create();
  const current = store.begin('reference-a', 'A', sheets());
  store.finish(current, saved);
  storage.setItem(LEGACY_FICHA_COPIES_KEY, JSON.stringify([
    { referenceId: 'reference-a', code: 'Old A' },
    { referenceId: 'reference-b', code: 'B' },
  ]));
  const reopened = create();
  reopened.restore();
  assert.equal(reopened.ref.current['reference-a'].token, current.token);
  assert.equal(reopened.ref.current['reference-a'].copy.status, 'saved');
  assert.equal(reopened.ref.current['reference-b'].copy.status, 'pending');
  assert.equal(storage.getItem(LEGACY_FICHA_COPIES_KEY), null);
});

test('storage failures keep pending and completed notices usable in the active session', () => {
  const storage = sharedStorage();
  const { create } = harness(storage);
  const store = create();
  store.restore();
  storage.setItem = () => { throw new Error('Storage quota exceeded'); };
  const ticket = store.begin('reference-a', 'A', sheets());
  assert.equal(store.isCurrent(ticket), true);
  assert.equal(store.finish(ticket, saved).copy.status, 'saved');
  assert.equal(store.ref.current['reference-a'].copy.status, 'saved');
  const unavailable = harness(null).create();
  unavailable.restore();
  const local = unavailable.begin('reference-b', 'B', sheets('reference-b'));
  assert.equal(unavailable.finish(local, saved).copy.status, 'saved');
});
