import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import test from 'node:test';

function resource(id, data) {
  const header = Buffer.alloc(12);
  header.write('8BIM', 0, 'ascii');
  header.writeUInt16BE(id, 4);
  header.writeUInt32BE(data.length, 8);
  return Buffer.concat([header, data, data.length % 2 ? Buffer.from([0]) : Buffer.alloc(0)]);
}

function spotPsd(compression) {
  const header = Buffer.alloc(30);
  header.write('8BPS', 0, 'ascii');
  header.writeUInt16BE(1, 4);
  header.writeUInt16BE(1, 12);
  header.writeUInt32BE(1, 14);
  header.writeUInt32BE(1, 18);
  header.writeUInt16BE(8, 22);
  header.writeUInt16BE(7, 24);
  const display = Buffer.alloc(17);
  display.writeUInt32BE(1, 0);
  display.writeUInt16BE(65535, 6);
  display.writeUInt16BE(100, 14);
  display[16] = 2;
  const resources = Buffer.concat([
    resource(1006, Buffer.from([3, 82, 101, 100])),
    resource(1077, display),
  ]);
  const lengths = Buffer.alloc(4);
  lengths.writeUInt32BE(resources.length);
  const mode = Buffer.alloc(2);
  mode.writeUInt16BE(compression);
  const channel = compression === 2 ? zlib.deflateSync(Buffer.from([0])) : Buffer.from([0]);
  return Buffer.concat([header, lengths, resources, Buffer.alloc(4), mode, channel]);
}

function readerContext() {
  let pixels;
  const context = vm.createContext({
    window: {},
    require: name => name === 'zlib' ? zlib : null,
    setTimeout,
    TextDecoder,
    Blob,
    document: { createElement: () => ({
      getContext: () => ({
        createImageData: () => ({ data: new Uint8ClampedArray(4) }),
        putImageData: image => { pixels = [...image.data]; },
      }),
      toDataURL: () => 'data:image/png;base64,AA==',
    }) },
  });
  vm.runInContext(fs.readFileSync('extension/alpha-ficha/psd-reader.js', 'utf8'), context);
  return { context, pixels: () => pixels };
}

for (const compression of [0, 2]) {
  test(`CEP reader recognizes a multichannel spot PSD with compression ${compression}`, async () => {
    const bytes = spotPsd(compression);
    const { context, pixels } = readerContext();
    const result = await context.window.AlphaPsdReader({
      name: 'spot.psd', type: 'image/vnd.adobe.photoshop',
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    });
    assert.equal(result.isPsd, true);
    assert.equal(result.spotColors[0].name, 'Red');
    assert.equal(result.spotColors[0].hex, '#FF0000');
    assert.deepEqual(pixels(), [255, 0, 0, 255]);
  });
}

test('CEP reader opens a PSD when the older host lacks Blob.arrayBuffer', async () => {
  const bytes = spotPsd(2);
  const { context, pixels } = readerContext();
  const LegacyArrayBuffer = vm.runInContext('ArrayBuffer', context);
  const LegacyUint8Array = vm.runInContext('Uint8Array', context);
  context.FileReader = class {
    readAsArrayBuffer() {
      this.result = new LegacyArrayBuffer(bytes.length);
      new LegacyUint8Array(this.result).set(bytes);
      this.onload();
    }
  };
  const result = await context.window.AlphaPsdReader({ name: 'spot.psd', type: 'image/vnd.adobe.photoshop' });
  assert.equal(result.spotColors[0].hex, '#FF0000');
  assert.deepEqual(pixels(), [255, 0, 0, 255]);
});
