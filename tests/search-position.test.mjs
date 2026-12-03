import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../ui/src/utils/searchPanelPosition.ts', import.meta.url), 'utf8').catch(error => {
  if (error.code === 'ENOENT') return '';
  throw error;
});
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { getSearchPanelPosition } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('keeps the complete search panel within desktop, short, mobile and keyboard viewports', () => {
  assert.equal(typeof getSearchPanelPosition, 'function', 'The search needs to fit the available viewport space.');
  const cases = [
    [{ left: 128, width: 768, top: 280, bottom: 330 }, { width: 1024, height: 768, offsetTop: 0, offsetLeft: 0 }],
    [{ left: 150, width: 768, top: 460, bottom: 510 }, { width: 1024, height: 540, offsetTop: 0, offsetLeft: 0 }],
    [{ left: 8, width: 374, top: 200, bottom: 250 }, { width: 390, height: 650, offsetTop: 0, offsetLeft: 0 }],
    [{ left: 8, width: 374, top: 230, bottom: 280 }, { width: 390, height: 300, offsetTop: 200, offsetLeft: 0 }],
  ];
  for (const [anchor, viewport] of cases) {
    const panel = getSearchPanelPosition(anchor, viewport);
    assert.ok(panel.maxHeight > 0 && panel.maxHeight <= 416);
    assert.ok(panel.top >= viewport.offsetTop + 16);
    assert.ok(panel.left >= viewport.offsetLeft + 16);
    assert.ok(panel.left + panel.width <= viewport.offsetLeft + viewport.width - 16);
    assert.ok(panel.top + panel.maxHeight <= viewport.offsetTop + viewport.height - 16);
  }
  const short = getSearchPanelPosition(cases[1][0], cases[1][1]);
  assert.ok(short.top + short.maxHeight < cases[1][0].top, 'A panel near the bottom opens above the input.');
});
