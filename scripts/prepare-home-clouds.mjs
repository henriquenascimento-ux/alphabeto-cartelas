/** Export the supplied PSD without canvas premultiplication or generated artwork.
 * Usage: node scripts/prepare-home-clouds.mjs /absolute/path/to/nuvens-f.psd
 */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { initializeCanvas, readPsd } from 'ag-psd';

if (!process.argv[2]) throw new Error('Pass the original cloud PSD path.');
initializeCanvas(() => { throw new Error('Cloud exports must use original RGBA bytes.'); },
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }));
const bytes = readFileSync(process.argv[2]);
const psd = readPsd(bytes, { useImageData: true, skipCompositeImageData: true, skipThumbnail: true, skipLinkedFilesData: true });
const staging = mkdtempSync(join(tmpdir(), 'alphabeto-clouds-'));
try {
  const layers = psd.children.map(layer => {
    if (layer.hidden || layer.opacity !== 1 || layer.blendMode !== 'normal' || !layer.imageData) {
      throw new Error(`Unexpected cloud layer: ${layer.name}`);
    }
    const id = Number(layer.name.match(/\d+/)?.[0]);
    if (!(id >= 1 && id <= 7)) throw new Error(`Unknown cloud: ${layer.name}`);
    const { width, height, data } = layer.imageData;
    writeFileSync(join(staging, `cloud-${id}.rgba`), data);
    return { id, name: layer.name, width, height, left: layer.left, top: layer.top,
      rgbaSha256: createHash('sha256').update(data).digest('hex') };
  });
  if (layers.length !== 7) throw new Error('Expected the seven original PSD cloud layers.');
  writeFileSync(join(staging, 'layers.json'), JSON.stringify({
    name: 'nuvens f.psd', sha256: createHash('sha256').update(bytes).digest('hex'),
    width: psd.width, height: psd.height, layers,
  }));
  execFileSync('python', [fileURLToPath(new URL('./prepare_home_clouds.py', import.meta.url)), staging], { stdio: 'inherit' });
} finally {
  rmSync(staging, { recursive: true, force: true });
}
