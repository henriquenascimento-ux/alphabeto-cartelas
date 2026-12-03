import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import { isPsdFile, readIdentifierImage } from '../ui/src/utils/identifierImage.ts';

function resource(id, data) {
  const header = Buffer.alloc(12);
  header.write('8BIM', 0, 'ascii');
  header.writeUInt16BE(id, 4);
  header.writeUInt32BE(data.length, 8);
  return Buffer.concat([header, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
}

function spotPsb(compression) {
  const header = Buffer.alloc(30);
  header.write('8BPS', 0, 'ascii');
  header.writeUInt16BE(2, 4);
  header.writeUInt16BE(2, 12);
  header.writeUInt32BE(1, 14);
  header.writeUInt32BE(2, 18);
  header.writeUInt16BE(8, 22);
  header.writeUInt16BE(7, 24);
  const display = Buffer.alloc(4 + 13 * 2);
  display.writeUInt32BE(1, 0);
  display.writeUInt16BE(65535, 4 + 2);
  display.writeUInt16BE(100, 4 + 10);
  display[4 + 12] = 2;
  display.writeUInt16BE(65535, 4 + 13 + 6);
  display.writeUInt16BE(100, 4 + 13 + 10);
  display[4 + 13 + 12] = 2;
  const resources = Buffer.concat([
    resource(1006, Buffer.from([3, 82, 101, 100, 4, 66, 108, 117, 101])),
    resource(1077, display),
  ]);
  const resourceLength = Buffer.alloc(4);
  resourceLength.writeUInt32BE(resources.length);
  const layerLength = Buffer.alloc(8);
  layerLength.writeBigUInt64BE(3n);
  const mode = Buffer.alloc(2);
  mode.writeUInt16BE(compression);
  const raw = Buffer.from([0, 255, 255, 0]);
  let data = raw;
  if (compression === 1) {
    const rowCounts = Buffer.alloc(8);
    rowCounts.writeUInt32BE(3, 0);
    rowCounts.writeUInt32BE(3, 4);
    data = Buffer.concat([rowCounts, Buffer.from([1, 0, 255, 1, 255, 0])]);
  } else if (compression === 2) {
    data = deflateSync(raw);
  } else if (compression === 3) {
    data = deflateSync(Buffer.from([0, 255, 255, 1]));
  }
  return Buffer.concat([header, resourceLength, resources, layerLength, Buffer.alloc(3), mode, data]);
}

for (const compression of [0, 1, 2, 3]) {
  test(`identifies PSB spot channels and previews compression ${compression}`, async () => {
    const captured = [];
    const previousDocument = globalThis.document;
    globalThis.document = {
      createElement: () => ({
        getContext: () => ({
          createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
          putImageData: image => captured.push([...image.data]),
        }),
        toDataURL: () => 'data:image/png;base64,AA==',
      }),
    };
    try {
      const file = new File([spotPsb(compression)], 'separacao.PSB');
      file.arrayBuffer = () => { throw new Error('The entire PSB must not be read into memory'); };
      assert.equal(isPsdFile(file), true);
      const result = await readIdentifierImage(file);
      assert.equal(result.format, 'PSB');
      assert.equal(result.isPsd, true);
      assert.deepEqual(result.spotColors.map(color => ({ name: color.name, hex: color.hex })), [
        { name: 'Red', hex: '#FF0000' },
        { name: 'Blue', hex: '#0000FF' },
      ]);
      assert.deepEqual(captured, [[255, 0, 0, 255, 0, 0, 255, 255]]);
    } finally {
      globalThis.document = previousDocument;
    }
  });
}
