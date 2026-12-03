import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const registry = {};
const source = await readFile(new URL('../ui/src/utils/extensionPreviews.ts', import.meta.url), 'utf8');
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: registry });
const publicRoot = resolve('public');
const names = [
  'ALPHABETO-FICHAS-1.3.0-Setup.exe',
  'ALPHABETO-Identificador-Photoshop-1.1.1-Setup.exe',
  'ALPHABETO-Extensoes-Illustrator-Photoshop-1.0.2-Setup.exe',
  'ALPHA_HPGL_CEP_Illustrator_Photoshop_v1.0.2 (1).zip',
];

test('every published extension has its actual interface, including both panels in the combined installer', async () => {
  const versions = ['1.3.0', '1.1.1', '1.0.2', '1.0.2'];
  for (const [index, name] of names.entries()) {
    const cover = registry.extensionCover(name);
    assert.ok(cover, name);
    assert.equal(cover.version, versions[index]);
    assert.equal(cover.previews.length, index === 2 ? 2 : 1);
    for (const preview of cover.previews) {
      const path = resolve(publicRoot, `.${preview.url}`);
      const html = await readFile(path, 'utf8');
      assert.match(html, /<html lang="pt-BR">/);
      assert.doesNotMatch(html, /src=["']vendor\/CSInterface\.js/);
      assert.doesNotMatch(html, /http-equiv=["']Content-Security-Policy/i);
      for (const reference of html.matchAll(/<(?:script|img|link)\b[^>]*(?:src|href)=["']([^"']+)["']/g)) {
        const asset = resolve(reference[1].startsWith('/') ? publicRoot : dirname(path), `.${reference[1].startsWith('/') ? '' : '/'}${reference[1]}`);
        const bytes = await readFile(asset);
        assert.ok(bytes.byteLength, `${preview.url}: ${reference[1]}`);
        // Also verify every asset is present in the publication build.
        await readFile(resolve('dist/client', asset.slice(publicRoot.length + 1)));
        if (asset.endsWith('.js')) new vm.Script(bytes.toString(), { filename: asset });
      }
    }
  }
});

test('a custom index takes priority and other package versions do not receive an incorrect interface', () => {
  assert.equal(registry.extensionCover('ALPHABETO-FICHAS-2.0.0-Setup.exe'), null);
  assert.equal(registry.extensionCover('documentos.zip'), null);
  const cover = registry.extensionCover(names[0], '/api/downloads/preview/custom/index.html');
  assert.equal(cover.previews.length, 1);
  assert.equal(cover.previews[0].url, '/api/downloads/preview/custom/index.html');
});

test('the browser adapter initializes the exact catalog and Photoshop reader without an Adobe bridge', async () => {
  for (const folder of ['fichas-1.3.0', 'identificador-1.1.1']) {
    const context = vm.createContext({ document: { addEventListener() {} }, console });
    context.window = context;
    for (const file of ['browser.js', `${folder}/catalog-data.js`, `${folder}/psd-reader.js`]) {
      vm.runInContext(await readFile(resolve(publicRoot, 'extension-previews', file), 'utf8'), context, { filename: file });
    }
    assert.equal(typeof context.AlphaPsdReader, 'function');
    assert.ok(context.ALPHA_CATALOG.palettes.length > 0);
    assert.ok(context.ALPHA_CATALOG.palettes.reduce((total, palette) => total + palette.items.length, 0) > 100);
    assert.equal(context.__adobe_cep__, undefined);
    context.localStorage.setItem('draft', 'temporary');
    assert.equal(context.localStorage.getItem('draft'), 'temporary');
  }
});

test('the HPGL example uses the shipped parser and preserves its real physical dimensions', async () => {
  const context = vm.createContext({});
  context.window = context;
  vm.runInContext(await readFile(resolve(publicRoot, 'extension-previews/hpgl-1.0.2/js/hpgl.js'), 'utf8'), context);
  const doc = context.AlphaHPGL.parse('IN;SP1;PU0,0;PD4000,0,4000,6000,0,6000,0,0;PU;SP0;', 'Exemplo.plt');
  assert.equal(doc.widthCm, 10);
  assert.equal(doc.heightCm, 15);
  assert.equal(doc.strokes.length, 1);
  assert.match(context.AlphaHPGL.toSvg(doc, { preserveRealSize: true }), /width="100(?:\.0+)?mm"/);
});
