import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import { renderPsdComposite } from '../ui/src/utils/psdComposite.ts';

test('multichannel PSD artwork remains visible when DisplayInfo solidity is zero', async () => {
  const header = Buffer.alloc(30);
  header.write('8BPS', 0, 'ascii');
  header.writeUInt16BE(1, 4);
  header.writeUInt16BE(2, 12);
  header.writeUInt32BE(1, 14);
  header.writeUInt32BE(2, 18);
  header.writeUInt16BE(8, 22);
  header.writeUInt16BE(7, 24);

  // The header already contains the zero-length color data field.
  // Add zero-length image resources and layer/mask information.
  // Uncompressed planar pixels: blue background then red artwork over pixel 1.
  const data = Buffer.concat([header, Buffer.alloc(8), Buffer.from([0, 0, 0, 0, 0, 255])]);
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  const image = await renderPsdComposite(buffer, [
    { name: 'fundo', hex: '#0000FF', channelIndex: 0, opacity: 0.5 },
    { name: 'arte', hex: '#FF0000', channelIndex: 1, opacity: 0 },
  ]);

  assert.equal(image.width, 2);
  assert.equal(image.height, 1);
  assert.deepEqual([...image.data], [255, 0, 0, 255, 0, 0, 255, 255]);
});

for (const compression of [1, 2, 3]) {
  test(`PSD channel preview still supports compression ${compression}`, async () => {
    const header = Buffer.alloc(30);
    header.write('8BPS', 0, 'ascii');
    header.writeUInt16BE(1, 4);
    header.writeUInt16BE(1, 12);
    header.writeUInt32BE(1, 14);
    header.writeUInt32BE(2, 18);
    header.writeUInt16BE(8, 22);
    header.writeUInt16BE(7, 24);
    const mode = Buffer.alloc(2);
    mode.writeUInt16BE(compression);
    const channel = compression === 1
      ? Buffer.from([0, 3, 1, 0, 255])
      : deflateSync(Buffer.from([0, 255]));
    const data = Buffer.concat([header, Buffer.alloc(8), mode, channel]);
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    const image = await renderPsdComposite(buffer, [
      { name: 'arte', hex: '#FF0000', channelIndex: 0, opacity: 0 },
    ]);
    assert.deepEqual([...image.data], [255, 0, 0, 255, 255, 255, 255, 255]);
  });
}
