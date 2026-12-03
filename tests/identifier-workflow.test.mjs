import assert from 'node:assert/strict';
import test from 'node:test';
import { inferChannelComplement, renumberTelas } from '../ui/src/utils/identifierWorkflow.ts';

test('deleting a color closes the gap in screen numbers without changing their order', () => {
  const colors = [
    { id: 'a', tela: 1, name: 'Cor A' },
    { id: 'b', tela: 2, name: 'Cor B' },
    { id: 'c', tela: 3, name: 'Cor C' },
  ];
  const remaining = renumberTelas(colors.filter(color => color.id !== 'a'));
  assert.deepEqual(remaining.map(({ id, tela }) => ({ id, tela })), [
    { id: 'b', tela: 1 },
    { id: 'c', tela: 2 },
  ]);
  assert.deepEqual(colors.map(color => color.tela), [1, 2, 3]);
});

test('PSD channel names set the matching finish on their ficha color', () => {
  assert.equal(inferChannelComplement('02 RELEVO'), 'Relevo');
  assert.equal(inferChannelComplement('Floco - azul'), 'Floco');
  assert.equal(inferChannelComplement('Metal Color 123'), 'Metal Color');
  assert.equal(inferChannelComplement('metal-color'), 'Metal Color');
  assert.equal(inferChannelComplement('GLITER'), 'Glitter');
  assert.equal(inferChannelComplement('glitter e relevo'), 'Relevo · Glitter');
  assert.equal(inferChannelComplement('Azul Royal'), undefined);
});
