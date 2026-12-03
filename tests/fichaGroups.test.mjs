import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupFichasByReference,
  getFichaReferenceId,
  createReferenceDraft,
  createFichaId,
  fichaWorkspaceReducer,
  initialFichaWorkspace,
} from '../ui/src/utils/fichaGroups.ts';

const first = {
  id: 'a1', code: 'A-100', placement: 'FRENTE', type: 'silk',
  designer: 'ANA', fabric: 'Algodão', price: '12,50',
  colors: [{ name: 'Azul', reference: '01', hex: '#0000ff' }],
  images: ['first.png'], sublimationGallery: ['detail.png'],
  createdAt: '2026-10-01T10:00:00.000Z', displayOrder: 0,
};
const second = {
  ...first, id: 'a2', type: 'sublimation', designer: 'CAROL',
  createdAt: '2026-10-02T10:00:00.000Z', updatedAt: '2026-10-20T10:00:00.000Z',
};
const other = { ...first, id: 'b1', code: 'B-200', designer: 'KAREN' };
const reduce = (state, action) => fichaWorkspaceReducer(state, action);
const loaded = () => reduce(initialFichaWorkspace, { type: 'loaded', entries: [second, other, first] });
const openA = () => reduce(loaded(), { type: 'opened', ficha: first });

test('refresh merges remote fields and new siblings while preserving local edits', () => {
  let state = openA();
  const id = state.editReferenceId;
  state = reduce(state, { type: 'updated', referenceId: id, ficha: { ...state.drafts[id].fichas[0], designer: 'LOCAL' } });
  state = reduce(state, { type: 'loaded', entries: [
    { ...first, fabric: 'REMOTE FABRIC' }, { ...second, price: '25,00' }, other,
    { ...second, id: 'a3', displayOrder: 2 },
  ] });
  const group = state.drafts[id];
  assert.equal(group.fichas[0].designer, 'LOCAL');
  assert.equal(group.fichas[0].fabric, 'REMOTE FABRIC');
  assert.equal(group.fichas.find(f => f.id === 'a2').price, '25,00');
  assert.deepEqual(group.fichas.map(f => f.id), ['a1', 'a2', 'a3']);
});

test('refresh removes a remotely deleted untouched sibling from a dirty group', () => {
  let state = openA();
  const id = state.editReferenceId;
  state = reduce(state, { type: 'updated', referenceId: id, ficha: { ...state.drafts[id].fichas[0], designer: 'LOCAL' } });
  state = reduce(state, { type: 'loaded', entries: [first, other] });
  assert.deepEqual(state.drafts[id].fichas.map(f => f.id), ['a1']);
  assert.equal(state.drafts[id].fichas[0].designer, 'LOCAL');
});

test('failed staged library additions do not accumulate across retries', () => {
  let state = openA();
  const previous = state.drafts[state.editReferenceId];
  for (const addedId of ['attempt1', 'attempt2']) {
    const sent = { ...previous, fichas: [...previous.fichas, { ...previous.fichas[0], id: addedId }] };
    state = reduce(state, { type: 'staged', draft: sent });
    assert.equal(state.drafts[previous.id].fichas.length, 3);
    state = reduce(state, { type: 'save-failed', sent, previous });
    assert.deepEqual(state.drafts[previous.id].fichas.map(f => f.id), ['a1', 'a2']);
  }
});

test('failure rollback preserves edits made while the save request was in flight', () => {
  let state = openA();
  const previous = state.drafts[state.editReferenceId];
  const sent = { ...previous, fichas: previous.fichas.map(f => ({ ...f, fabric: 'SENT' })) };
  state = reduce(state, { type: 'staged', draft: sent });
  state = reduce(state, { type: 'updated', referenceId: sent.id, ficha: { ...sent.fichas[0], fabric: 'NEWER' } });
  state = reduce(state, { type: 'save-failed', sent, previous });
  assert.equal(state.drafts[sent.id].fichas[0].fabric, 'NEWER');
});

test('saving a new sibling retains reference order until and after refresh', () => {
  let state = reduce(initialFichaWorkspace, { type: 'loaded', entries: [first, { ...other, displayOrder: 10 }] });
  const b = groupFichasByReference(state.entries).find(g => g.code === other.code);
  const added = { ...b.fichas[0], id: 'b2', displayOrder: 11 };
  const sent = { ...b, fichas: [...b.fichas, added], selectedFichaId: added.id };
  state = reduce(state, { type: 'staged', draft: sent });
  state = reduce(state, { type: 'saved', sent, entries: sent.fichas });
  assert.deepEqual(groupFichasByReference(state.entries).map(g => g.code), ['A-100', 'B-200']);
});

test('reordering references keeps an unsaved new sheet after the original first ficha', () => {
  let state = reduce(initialFichaWorkspace, { type: 'loaded', entries: [first, { ...other, displayOrder: 1 }, { ...other, id: 'b2', displayOrder: 2 }] });
  state = reduce(state, { type: 'opened', ficha: first });
  const id = state.editReferenceId;
  state = reduce(state, { type: 'added', referenceId: id, source: 'first', id: 'a-new', createdAt: '2026-10-20T11:00:00.000Z' });
  state = reduce(state, { type: 'reordered', ids: ['b1', 'b2', 'a1'] });
  assert.deepEqual(state.drafts[id].fichas.map(f => f.id), ['a1', 'a-new']);
  assert.ok(state.drafts[id].fichas[1].displayOrder > state.drafts[id].fichas[0].displayOrder);
});

test('reference and sheet creation work without crypto.randomUUID in an HTTP preview', t => {
  t.mock.method(crypto, 'randomUUID', () => { throw new TypeError('crypto.randomUUID is not a function'); });
  const draft = createReferenceDraft();
  const nextId = createFichaId();
  assert.match(draft.id, /^reference-[a-f0-9]{32}$/);
  assert.match(nextId, /^ficha-[a-f0-9]{32}$/);
  assert.notEqual(draft.fichas[0].id, nextId);
});

test('library groups Silk and Sublimation by reference, with the original first sheet stable after saves', () => {
  const groups = groupFichasByReference([second, other, first]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.find(g => g.code === 'A-100').fichas.map(f => f.id), ['a1', 'a2']);
  assert.deepEqual(groups.find(g => g.code === 'B-200').fichas.map(f => f.id), ['b1']);
});

test('legacy and saved group identities stay compatible; blank codes remain separate', () => {
  const id = getFichaReferenceId(first);
  const groups = groupFichasByReference([
    first, { ...second, code: ' a-100 ', referenceId: id },
    { ...other, id: 'blank1', code: '' }, { ...other, id: 'blank2', code: ' ' },
  ]);
  assert.equal(groups.length, 3);
  assert.equal(groups.find(g => g.id === id).fichas.length, 2);
  assert.notEqual(getFichaReferenceId({ ...first, code: 'A-100/X' }), id);
});

test('opening and navigating a reference never selects a sheet from another reference', () => {
  let state = openA();
  let draft = state.drafts[state.editReferenceId];
  assert.deepEqual(draft.fichas.map(f => f.id), ['a1', 'a2']);
  state = reduce(state, { type: 'selected', referenceId: draft.id, fichaId: 'b1' });
  assert.equal(state.drafts[draft.id].selectedFichaId, 'a1');
  state = reduce(state, { type: 'selected', referenceId: draft.id, fichaId: 'a2' });
  assert.equal(state.drafts[draft.id].selectedFichaId, 'a2');
});

test('Nova ficha inherits all content from the edited first sheet even while the second is selected', () => {
  let state = openA();
  const id = state.editReferenceId;
  state = reduce(state, { type: 'updated', referenceId: id, ficha: { ...state.drafts[id].fichas[0], designer: 'HENRIQUE' } });
  state = reduce(state, { type: 'selected', referenceId: id, fichaId: 'a2' });
  state = reduce(state, { type: 'added', referenceId: id, source: 'first', id: 'a3', createdAt: '2026-10-20T11:00:00.000Z' });
  const draft = state.drafts[id];
  const added = draft.fichas[2];
  assert.equal(draft.selectedFichaId, 'a3');
  assert.equal(added.designer, 'HENRIQUE');
  assert.equal(added.code, 'A-100');
  assert.equal(added.fabric, 'Algodão');
  assert.equal(added.type, 'silk');
  assert.equal(added.price, '12,50');
  assert.deepEqual(added.images, ['first.png']);
  assert.deepEqual(added.sublimationGallery, ['detail.png']);
  assert.deepEqual(added.colors, [{ name: 'Azul', reference: '01', hex: '#0000ff' }]);
  assert.notEqual(added.colors, draft.fichas[0].colors);
  assert.notEqual(added.colors[0], draft.fichas[0].colors[0]);
  assert.equal(added.libraryId, undefined);
  assert.equal(added.updatedAt, undefined);
  assert.equal(added.createdAt, '2026-10-20T11:00:00.000Z');
  assert.equal(added.displayOrder, 2);
  assert.equal(state.entries.length, 3);
});

test('editing a shared reference code preserves the group and sheet-specific information', () => {
  let state = openA();
  const id = state.editReferenceId;
  state = reduce(state, { type: 'updated', referenceId: id, ficha: { ...state.drafts[id].fichas[1], code: 'A-101', fabric: 'Malha' } });
  assert.deepEqual(state.drafts[id].fichas.map(f => f.code), ['A-101', 'A-101']);
  assert.deepEqual(state.drafts[id].fichas.map(f => f.fabric), ['Algodão', 'Malha']);
  assert.deepEqual(state.drafts[id].fichas.map(f => getFichaReferenceId(f)), [id, id]);
  assert.equal(state.entries.find(f => f.id === 'a1').code, 'A-100');
});

test('a new reference is blank and separate from the saved library until saving', () => {
  const draft = createReferenceDraft();
  const state = reduce(openA(), { type: 'started', draft });
  assert.equal(draft.fichas[0].code, '');
  assert.equal(draft.fichas[0].designer, '');
  assert.deepEqual(draft.fichas[0].colors, []);
  assert.equal(state.entries.length, 3);
  assert.equal(state.createReferenceId, draft.id);
  assert.notEqual(state.editReferenceId, draft.id);
});

test('saving a whole reference merges all sheets and does not steal another open reference', () => {
  let state = openA();
  const id = state.editReferenceId;
  state = reduce(state, { type: 'added', referenceId: id, source: 'first', id: 'a3', createdAt: '2026-10-20T11:00:00.000Z' });
  const sent = state.drafts[id];
  state = reduce(state, { type: 'opened', ficha: other });
  const bId = state.editReferenceId;
  state = reduce(state, { type: 'saved', sent, entries: sent.fichas.map(f => ({ ...f, libraryId: f.id, updatedAt: '2026-10-20T12:00:00.000Z' })) });
  assert.equal(state.editReferenceId, bId);
  assert.deepEqual(state.drafts[bId].fichas.map(f => f.id), ['b1']);
  assert.equal(state.entries.length, 4);
  const reloaded = groupFichasByReference(state.entries);
  assert.deepEqual(reloaded.find(g => g.id === id).fichas.map(f => f.id), ['a1', 'a2', 'a3']);
});

test('a delayed save preserves edits made after the request was sent', () => {
  let state = openA();
  const id = state.editReferenceId;
  const sent = state.drafts[id];
  state = reduce(state, { type: 'updated', referenceId: id, ficha: { ...sent.fichas[0], designer: 'DANIEL' } });
  state = reduce(state, { type: 'saved', sent, entries: sent.fichas.map(f => ({ ...f, libraryId: f.id, updatedAt: '2026-10-20T12:00:00.000Z' })) });
  assert.equal(state.drafts[id].fichas[0].designer, 'DANIEL');
  assert.equal(state.entries.find(f => f.id === 'a1').designer, 'ANA');
});

test('deletion selects only remaining members and clearing the last sheet never opens another group', () => {
  let state = openA();
  const id = state.editReferenceId;
  state = reduce(state, { type: 'deleted', ids: ['a1'] });
  assert.equal(state.drafts[id].selectedFichaId, 'a2');
  assert.deepEqual(state.drafts[id].fichas.map(f => f.id), ['a2']);
  state = reduce(state, { type: 'deleted', ids: ['a2'] });
  assert.equal(state.editReferenceId, null);
  assert.deepEqual(state.entries.map(f => f.id), ['b1']);
});
