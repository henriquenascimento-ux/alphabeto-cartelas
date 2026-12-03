import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { webcrypto } from 'node:crypto';

const require = createRequire(import.meta.url);
export function moduleLoader(overrides = {}, globals = {}) {
  const cache = new Map();
  function load(path) {
    const url = path instanceof URL ? path : new URL(path, import.meta.url);
    if (cache.has(url.href)) return cache.get(url.href);
    if (url.pathname.endsWith('.json')) {
      const value = JSON.parse(readFileSync(url, 'utf8')); cache.set(url.href, value); return value;
    }
    const exports = {}; cache.set(url.href, exports);
    vm.runInNewContext(ts.transpileModule(readFileSync(url, 'utf8'), { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    } }).outputText, {
      exports, structuredClone, atob, btoa, TextEncoder, TextDecoder, crypto: webcrypto,
      Request, Response, Headers, URL, Blob, File, FormData, Uint8Array, ArrayBuffer, console, fetch,
      ...globals,
      require(name) {
        if (name in overrides) return overrides[name];
        if (name.startsWith('.')) {
          const base = new URL(name, url);
          const resolved = ['', '.ts', '.tsx'].map(ext => new URL(base.href + ext)).find(file => existsSync(file));
          if (!resolved) throw new Error(`Missing module ${name}`);
          return load(resolved);
        }
        return require(name);
      },
    });
    return exports;
  }
  return load;
}

export function elements(node, output = []) {
  if (Array.isArray(node)) { node.forEach(child => elements(child, output)); return output; }
  if (!node || typeof node !== 'object') return output;
  if (typeof node.type === 'function') return elements(node.type(node.props), output);
  output.push(node); elements(node.props?.children, output); return output;
}
