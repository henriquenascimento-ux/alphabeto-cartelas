import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { deflateSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const modules = new Map();
function load(path) {
  const url = new URL(path, import.meta.url);
  if (modules.has(url.href)) return modules.get(url.href);
  const exports = {};
  const source = readFileSync(url, 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  } }).outputText, { exports, ArrayBuffer, Blob, DataView, Uint8Array, Uint8ClampedArray,
    TextDecoder, DecompressionStream, setTimeout, console, require: name => name.startsWith('.')
      ? load(new URL(name + '.ts', url).href) : require(name) });
  modules.set(url.href, exports);
  return exports;
}

// A real range-readable file contract with a sparse layer section. Loading the
// entire original is a regression: only the composite/strips belong in memory.
function sparseFile(size, segments, name) {
  const reads = [];
  return { size, name, reads, async arrayBuffer() { throw Error('Original loaded in full'); },
    slice(start, end = size) {
      assert.ok(end - start <= 8 * 1024 * 1024, 'range reads must stay bounded');
      reads.push([start, end]);
      const bytes = new Uint8Array(end - start);
      for (const [offset, data] of segments) {
        const left = Math.max(start, offset), right = Math.min(end, offset + data.length);
        if (right > left) bytes.set(data.subarray(left - offset, right - offset), left - start);
      }
      return new Blob([bytes]);
    },
  };
}

function photoshop(version, { mode = 3, depth = 8, compression = 0 } = {}) {
  const channels = mode === 4 ? 4 : 3;
  const header = Buffer.alloc(version === 1 ? 38 : 42);
  header.write('8BPS'); header.writeUInt16BE(version, 4); header.writeUInt16BE(channels, 12);
  header.writeUInt32BE(20, 14); header.writeUInt32BE(20, 18);
  header.writeUInt16BE(depth, 22); header.writeUInt16BE(mode, 24);
  const layerSize = 120 * 1024 * 1024;
  if (version === 1) header.writeUInt32BE(layerSize, 34);
  else header.writeBigUInt64BE(BigInt(layerSize), 34);
  const values = mode === 4 ? [0, 255, 255, 255] : [255, 0, 0];
  const rowBytes = 20 * depth / 8;
  const rows = [];
  for (let c = 0; c < channels; c++) for (let y = 0; y < 20; y++) {
    const row = Buffer.alloc(rowBytes);
    for (let x = 0; x < 20; x++) {
      const value = compression === 3 && x > 0 ? 0 : values[c];
      if (depth === 16) row.writeUInt16BE(value * 257, x * 2); else row[x] = value;
    }
    rows.push(row);
  }
  let body;
  if (compression === 1) {
    const table = Buffer.alloc(rows.length * (version === 2 ? 4 : 2));
    const encoded = rows.map((row, i) => {
      const result = Buffer.concat([Buffer.from([row.length - 1]), row]);
      if (version === 2) table.writeUInt32BE(result.length, i * 4); else table.writeUInt16BE(result.length, i * 2);
      return result;
    });
    body = Buffer.concat([table, ...encoded]);
  } else body = compression >= 2 ? deflateSync(Buffer.concat(rows)) : Buffer.concat(rows);
  const tag = Buffer.alloc(2); tag.writeUInt16BE(compression);
  const offset = header.length + layerSize, composite = Buffer.concat([tag, body]);
  return sparseFile(offset + composite.length, [[0, header], [offset, composite]], version === 1 ? 'large.psd' : 'large.psb');
}

for (const version of [1, 2]) for (const compression of [0, 1, 2, 3]) {
  test(`Photoshop v${version} compression ${compression}: >100 MB layers are skipped and preview is 10%`, async () => {
    const { readIndustrialPhotoshop } = load('../ui/src/utils/industrialPhotoshopImage.ts');
    const file = photoshop(version, { compression });
    const result = await readIndustrialPhotoshop(file);
    assert.equal(result.width, 2); assert.equal(result.height, 2);
    assert.deepEqual([...result.data], Array(4).fill([255, 0, 0, 255]).flat());
    assert.ok(file.reads.reduce((n, [a, b]) => n + b - a, 0) < 10000);
  });
}
for (const compression of [0, 1, 2, 3]) test(`16-bit CMYK Photoshop compression ${compression} produces the cyan composite`, async () => {
  const result = await load('../ui/src/utils/industrialPhotoshopImage.ts').readIndustrialPhotoshop(photoshop(1, { mode: 4, depth: 16, compression }));
  assert.deepEqual([...result.data.slice(0, 4)], [0, 255, 255, 255]);
});

function tiff({ compressed = false, big = false, orientation = 1, planar = false } = {}) {
  const dataOffset = 120 * 1024 * 1024;
  const raw = Buffer.alloc(20 * 20 * 3);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
    const i = (y * 20 + x) * 3;
    raw.set(y < 10 ? (x < 10 ? [255,0,0] : [0,255,0]) : (x < 10 ? [0,0,255] : [255,255,255]), i);
  }
  const pixels = compressed ? deflateSync(raw) : raw;
  const tags = [[256,4,20],[257,4,20],[258,3,8],[259,3,compressed ? 8 : 1],[262,3,2],
    [273,big ? 16 : 4,dataOffset],[274,3,orientation],[277,3,3],[278,4,20],[279,4,pixels.length],[284,3,planar ? 2 : 1]];
  const bytes = Buffer.alloc(1024); bytes.write('II'); bytes.writeUInt16LE(big ? 43 : 42,2);
  const start = big ? 16 : 8;
  if (big) { bytes.writeUInt16LE(8,4); bytes.writeBigUInt64LE(16n,8); bytes.writeBigUInt64LE(BigInt(tags.length),16); }
  else { bytes.writeUInt32LE(8,4); bytes.writeUInt16LE(tags.length,8); }
  tags.forEach(([tag,type,value], i) => {
    const at = start + (big ? 8 : 2) + i * (big ? 20 : 12);
    bytes.writeUInt16LE(tag,at); bytes.writeUInt16LE(type,at+2);
    if (big) { bytes.writeBigUInt64LE(1n,at+4); bytes.writeBigUInt64LE(BigInt(value),at+12); }
    else { bytes.writeUInt32LE(1,at+4); bytes.writeUInt32LE(value,at+8); }
  });
  return sparseFile(dataOffset + pixels.length, [[0,bytes],[dataOffset,pixels]], 'large.tiff');
}
for (const big of [false,true]) for (const compressed of [false,true]) test(`TIFF big=${big} deflate=${compressed} skips large Photoshop data and preserves all quadrants`, async () => {
  const result = await load('../ui/src/utils/industrialTiffImage.ts').readIndustrialTiff(tiff({big,compressed}));
  assert.equal(result.width,2); assert.equal(result.height,2);
  assert.deepEqual([...result.data], [255,0,0,255, 0,255,0,255, 0,0,255,255, 255,255,255,255]);
});
test('TIFF orientation is applied to the preview', async () => {
  const result = await load('../ui/src/utils/industrialTiffImage.ts').readIndustrialTiff(tiff({orientation:6}));
  assert.deepEqual([...result.data], [0,0,255,255, 255,0,0,255, 255,255,255,255, 0,255,0,255]);
});
test('unsupported TIFF layouts fail explicitly instead of adding a corrupt image', async () => {
  await assert.rejects(() => load('../ui/src/utils/industrialTiffImage.ts').readIndustrialTiff(tiff({planar:true})), /planar|separad/i);
});
test('malformed Photoshop files fail before large allocations', async () => {
  await assert.rejects(() => load('../ui/src/utils/industrialPhotoshopImage.ts').readIndustrialPhotoshop(new Blob(['broken'])), /inválido|incompleto/i);
});
