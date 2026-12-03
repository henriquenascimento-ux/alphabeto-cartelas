import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const bridge = fs.readFileSync(path.join(root, 'ui/src/utils/psdComposite.ts'), 'utf8')
  .replace(/^import type[^\n]*\r?\n/, '').replace(/^export /gm, '');
let identifier = fs.readFileSync(path.join(root, 'ui/src/utils/identifierImage.ts'), 'utf8')
  .replace(/^import \{ renderPsdComposite \} from '\.\/psdComposite';\r?\n/, '')
  .replace(/^export /gm, '');
identifier = identifier.replace(
  'if (bitsPerChannel === 8 && [1, 3, 7].includes(colorMode) &&\n      (colorMode === 7 || spotColors.length > 0 || width * height > MAX_PSD_PIXELS)) {',
  'if (bitsPerChannel === 8 && [1, 3, 7].includes(colorMode)) {',
);
const fallback = identifier.indexOf('  if (width * height > MAX_PSD_PIXELS || colorMode === 7) {');
if (fallback < 0) throw new Error('PSD reader changed; update the CEP adapter.');
identifier = identifier.slice(0, fallback) + "  throw new Error('Este modo de PSD não pode ser aberto na extensão.');\n}\n";
const source = `${bridge}\n${identifier}\nwindow.AlphaPsdReader = readIdentifierImage;`;
const result = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.None } });
if (/\b(?:exports\.|require\(|\bimport\s*\()/.test(result.outputText)) {
  throw new Error('CEP reader contains a module dependency and cannot run as a panel script.');
}
const targets = process.argv.slice(2).length ? process.argv.slice(2) : ['alpha-ficha', 'alpha-photoshop'];
for (const extension of targets) {
  fs.writeFileSync(path.join(root, 'extension', extension, 'psd-reader.js'), result.outputText);
}
console.log('CEP PSD reader built from the site parser.');
