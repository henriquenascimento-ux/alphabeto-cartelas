import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const api = {};
try {
  const source = await readFile(new URL('../ui/src/utils/industrialFicha.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText,
    { exports: api, structuredClone, atob, btoa });
} catch (error) { if (error.code !== 'ENOENT') throw error; }
const plain = value => JSON.parse(JSON.stringify(value));
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAt8AAAAASUVORK5CYII=';

test('the industrial ficha module is available independently from nesting', () => {
  assert.equal(typeof api.createIndustrialProject, 'function', 'Industrial ficha creation is missing');
});

if (api.createIndustrialProject) {
  test('both independent size groups preserve the desktop production print order', () => {
    const project = api.createIndustrialProject();
    assert.deepEqual(Object.keys(project.groups), ['numeric', 'letter']);
    assert.deepEqual(plain(api.printSequence('numeric')), ['2','4','6','8','10','12','todos','todos','todos','rapport','rapport','rapport']);
    assert.deepEqual(plain(api.printSequence('letter')), ['M','G','GG','EX','todos','todos','todos','rapport','rapport','rapport']);
  });
  test('master identification and production choices stay linked within their own group', () => {
    let project = api.createIndustrialProject();
    project = api.updateIndustrialField(project, 'numeric', '8', 'reference', '50.123');
    project = api.updateIndustrialField(project, 'numeric', '2', 'fabric', 'POPELINE');
    project = api.updateIndustrialField(project, 'numeric', '8', 'colors', 'AZUL');
    for (const fields of Object.values(project.groups.numeric.fields_by_page)) {
      assert.equal(fields.reference, '50.123');
      assert.equal(fields.fabric, 'POPELINE');
    }
    assert.equal(project.groups.numeric.fields_by_page['2'].colors, '');
    assert.equal(project.groups.numeric.fields_by_page['8'].colors, 'AZUL');
    assert.equal(project.groups.letter.fields_by_page.M.reference, '');
  });
  test('copying fields to the group preserves every separate size image', () => {
    let project = api.createIndustrialProject();
    project.groups.numeric.sizes['2'] = 'data:image/png;base64,' + png;
    project.groups.numeric.sizes['4'] = null;
    project = api.updateIndustrialField(project, 'numeric', '4', 'observations', 'CONFERIR PILOTO');
    const copied = api.copyIndustrialFields(project, 'numeric', '4');
    assert.equal(copied.groups.numeric.fields_by_page['2'].observations, 'CONFERIR PILOTO');
    assert.equal(copied.groups.numeric.sizes['2'], 'data:image/png;base64,' + png);
    assert.equal(copied.groups.numeric.sizes['4'], null);
    assert.equal(project.groups.numeric.fields_by_page['2'].observations, '');
  });
  test('original version 4 desktop projects import without losing images or page fields', () => {
    const original = api.createIndustrialProject();
    original.active_group = 'letter';
    original.groups.letter.sizes.GG = png;
    original.groups.letter.fields_by_page.M.reference = 'REF-EX';
    original.groups.letter.fields_by_page.GG.development_no = '123';
    const imported = api.parseIndustrialProject(original);
    assert.equal(imported.active_group, 'letter');
    assert.equal(imported.groups.letter.sizes.GG, 'data:image/png;base64,' + png);
    assert.equal(imported.groups.letter.fields_by_page.GG.reference, 'REF-EX');
    assert.equal(imported.groups.letter.fields_by_page.GG.development_no, '123');
    const exported = api.desktopIndustrialPayload(imported);
    assert.equal(exported.version, 4);
    assert.equal(exported.groups.letter.sizes.GG, png);
    assert.deepEqual(plain(api.parseIndustrialProject(exported)), plain(imported));
  });
  test('old desktop projects load their numeric data and leave the other group blank', () => {
    const imported = api.parseIndustrialProject({ version: 1, fields: { reference: 'ANTIGA', colors: 'VERDE' }, sizes: { '2': png } });
    assert.equal(imported.groups.numeric.fields_by_page['12'].reference, 'ANTIGA');
    assert.equal(imported.groups.numeric.fields_by_page.todos.colors, 'VERDE');
    assert.equal(imported.groups.letter.fields_by_page.M.reference, '');
  });
  test('corrupt projects and external image URLs are rejected before replacing a draft', () => {
    for (const input of [null, [], { version: 5 }, { groups: [] }, { sizes: { '2': 'https://example.com/image.png' } }, { sizes: { '2': 'not-image' } }]) {
      assert.throws(() => api.parseIndustrialProject(input));
    }
    const saved = api.createIndustrialProject();
    saved.groups.numeric.sizes['2'] = '/api/fichas/file?key=fichas%2Findustrial%2F12345678%2F0123456789abcdef01234567.png';
    assert.equal(api.parseIndustrialProject(saved).groups.numeric.sizes['2'], saved.groups.numeric.sizes['2']);
    assert.throws(() => api.desktopIndustrialPayload(saved), /imagem|carreg/i);
  });
}
