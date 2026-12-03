import { readPsdResources } from './identifierImage';
import { renderComposite } from './psdComposite';
import { readFileRange, previewDimensions, type ImageProgress, type IndustrialPixels } from './industrialImageFile';

export async function readIndustrialPhotoshop(file: Blob, progress?: ImageProgress): Promise<IndustrialPixels> {
  progress?.('Lendo a imagem composta do Photoshop');
  const header = new DataView(await readFileRange(file, 0, 30));
  if (header.getUint32(0) !== 0x38425053 || ![1, 2].includes(header.getUint16(4))) throw new Error('Este arquivo Photoshop não é válido.');
  const isPsb = header.getUint16(4) === 2;
  const sourceWidth = header.getUint32(18), sourceHeight = header.getUint32(14);
  previewDimensions(sourceWidth, sourceHeight);
  const colorEnd = 30 + header.getUint32(26);
  const resourcesSize = new DataView(await readFileRange(file, colorEnd, 4)).getUint32(0);
  const resourcesEnd = colorEnd + 4 + resourcesSize;
  // Photoshop image resources are small; never load the potentially GB-sized layer section.
  if (resourcesEnd > 32 * 1024 * 1024) throw new Error('Os metadados deste Photoshop excedem a memória disponível para conversão.');
  const { spotColors } = readPsdResources(await readFileRange(file, 0, resourcesEnd));
  const layerLengthBytes = isPsb ? 8 : 4;
  const layerHeader = new DataView(await readFileRange(file, resourcesEnd, layerLengthBytes));
  const layerSize = isPsb ? Number(layerHeader.getBigUint64(0)) : layerHeader.getUint32(0);
  const layerStart = resourcesEnd + layerLengthBytes;
  const imageOffset = layerStart + layerSize;
  await readFileRange(file, imageOffset, 2);
  // A negative layer count identifies the merged transparency channel. Extra
  // user alpha channels must not be mistaken for composite transparency.
  let hasAlpha = false;
  if (layerSize >= layerLengthBytes + 2) {
    const layerInfo = new DataView(await readFileRange(file, layerStart, layerLengthBytes + 2));
    const infoSize = isPsb ? Number(layerInfo.getBigUint64(0)) : layerInfo.getUint32(0);
    hasAlpha = infoSize >= 2 && layerInfo.getInt16(layerLengthBytes) < 0;
  }
  return renderComposite(file, spotColors, {
    channels: header.getUint16(12), sourceHeight, sourceWidth,
    depth: header.getUint16(22), mode: header.getUint16(24), imageOffset, isPsb,
  }, { scale: 0.1, maxEdge: 3200, hasAlpha, progress });
}
