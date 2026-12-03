import { renderPsdComposite, renderPsbComposite } from './psdComposite';

const RASTER_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PSD_PIXELS = 40_000_000;
const MAX_PREVIEW_EDGE = 3200;
const MAX_PSB_METADATA_BYTES = 128 * 1024 * 1024;

export interface IdentifierImage {
  src: string;
  isPsd: boolean;
  format: 'PSD' | 'PSB' | null;
  spotColors: SpotColor[];
}

export interface SpotColor {
  name: string;
  hex: string;
  channelIndex: number;
  opacity: number;
}

export function isPsdFile(file: File): boolean {
  return /\.(psd|psb)$/i.test(file.name) ||
    ['image/vnd.adobe.photoshop', 'application/x-photoshop', 'application/photoshop'].includes(file.type.toLowerCase());
}

export function isIdentifierImageFile(file: File): boolean {
  return isPsdFile(file) || RASTER_TYPES.has(file.type.toLowerCase()) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);
}

function readRaster(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('Não foi possível abrir a imagem.'));
    reader.onerror = () => reject(new Error('Não foi possível abrir a imagem.'));
    reader.readAsDataURL(file);
  });
}

function readBinary(file: Blob): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => reader.result instanceof ArrayBuffer
      ? resolve(reader.result)
      : reject(new Error('Não foi possível ler o PSD.'));
    reader.onerror = () => reject(new Error('Não foi possível ler o PSD.'));
    reader.readAsArrayBuffer(file);
  });
}

function labToRgbHex(l: number, a: number, b: number): string {
  const fy = (l + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const inverse = (value: number) => value ** 3 > 0.008856451679
    ? value ** 3
    : (116 * value - 16) / 903.2962963;
  // The PSD Lab values use D50. This matrix includes D50 to D65 adaptation.
  const x = 0.96422 * inverse(fx);
  const y = inverse(fy);
  const z = 0.82521 * inverse(fz);
  const linear = [
    3.1338561 * x - 1.6168667 * y - 0.4906146 * z,
    -0.9787684 * x + 1.9161415 * y + 0.0334540 * z,
    0.0719453 * x - 0.2289914 * y + 1.4052427 * z,
  ];
  return `#${linear.map(value => {
    const srgb = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, srgb)) * 255).toString(16).padStart(2, '0');
  }).join('').toUpperCase()}`;
}

export function readPsdResources(buffer: ArrayBuffer): { spotColors: SpotColor[] } {
  const view = new DataView(buffer);
  if (view.byteLength < 34 || String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== '8BPS') {
    throw new Error('Este arquivo não é um PSD válido.');
  }
  if (![1, 2].includes(view.getUint16(4))) throw new Error('Este arquivo Photoshop não é compatível.');

  const colorDataEnd = 30 + view.getUint32(26);
  if (colorDataEnd + 4 > view.byteLength) throw new Error('Este PSD está incompleto.');
  const resourcesEnd = colorDataEnd + 4 + view.getUint32(colorDataEnd);
  if (resourcesEnd > view.byteLength) throw new Error('Este PSD está incompleto.');

  let channelNames: string[] = [];
  let spotDataOffset = -1;
  let spotDataSize = 0;
  let displayDataOffset = -1;
  let displayDataSize = 0;
  let offset = colorDataEnd + 4;
  while (offset + 12 <= resourcesEnd) {
    const signature = String.fromCharCode(...new Uint8Array(buffer, offset, 4));
    if (signature !== '8BIM') break;
    const id = view.getUint16(offset + 4);
    const nameLength = view.getUint8(offset + 6);
    const nameBytes = Math.max(2, 1 + nameLength + ((1 + nameLength) % 2));
    const lengthOffset = offset + 6 + nameBytes;
    if (lengthOffset + 4 > resourcesEnd) break;
    const size = view.getUint32(lengthOffset);
    const dataOffset = lengthOffset + 4;
    if (dataOffset + size > resourcesEnd) break;

    if (id === 1006) {
      const names: string[] = [];
      let cursor = dataOffset;
      while (cursor < dataOffset + size) {
        const count = view.getUint8(cursor++);
        if (cursor + count > dataOffset + size) break;
        names.push(new TextDecoder('windows-1252').decode(new Uint8Array(buffer, cursor, count)));
        cursor += count;
      }
      channelNames = names;
    }

    if (id === 1067 && size >= 4 && view.getUint16(dataOffset) === 1) {
      spotDataOffset = dataOffset;
      spotDataSize = size;
    }

    if (id === 1077 && size >= 17 && view.getUint32(dataOffset) === 1) {
      displayDataOffset = dataOffset;
      displayDataSize = size;
    }

    offset = dataOffset + size + (size % 2);
  }
  const colorMode = view.getUint16(24);
  const baseChannelCount = colorMode === 3 || colorMode === 9 ? 3 : colorMode === 4 ? 4 : colorMode === 7 ? 0 : 1;
  const channelCount = view.getUint16(12);
  const spotColors: SpotColor[] = [];
  // DisplayInfo marks each channel's kind. Only kind 2 is a spot channel.
  if (displayDataOffset >= 0) {
    const count = Math.floor((displayDataSize - 4) / 13);
    for (let index = 0; index < count; index++) {
      const record = displayDataOffset + 4 + index * 13;
      const space = view.getUint16(record);
      let hex: string | null = null;
      if (space === 0) {
        hex = `#${[2, 4, 6].map(channel => Math.round(view.getUint16(record + channel) / 257).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
      } else if (space === 1) {
        const h = view.getUint16(record + 2) / 65535 * 360;
        const s = view.getUint16(record + 4) / 65535;
        const v = view.getUint16(record + 6) / 65535;
        const chroma = v * s;
        const secondary = chroma * (1 - Math.abs((h / 60) % 2 - 1));
        const values = h < 60 ? [chroma, secondary, 0]
          : h < 120 ? [secondary, chroma, 0]
          : h < 180 ? [0, chroma, secondary]
          : h < 240 ? [0, secondary, chroma]
          : h < 300 ? [secondary, 0, chroma]
          : [chroma, 0, secondary];
        hex = `#${values.map(value => Math.round((value + v - chroma) * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
      } else if (space === 7) {
        hex = labToRgbHex(
          view.getUint16(record + 2) / 100,
          view.getInt16(record + 4) / 100,
          view.getInt16(record + 6) / 100,
        );
      }
      const channelIndex = baseChannelCount + index;
      if (hex && view.getUint8(record + 12) === 2 && channelIndex < channelCount) {
        spotColors.push({
          name: channelNames[index] || `Canal ${index + 1}`,
          hex,
          channelIndex,
          opacity: Math.min(1, view.getUint16(record + 10) / 100),
        });
      }
    }
    return { spotColors };
  }

  // Older files may only have the alternate spot-color resource.
  if (spotDataOffset >= 0) {
    const count = view.getUint16(spotDataOffset + 2);
    if (4 + count * 14 <= spotDataSize) {
      for (let index = 0; index < count; index++) {
        const record = spotDataOffset + 4 + index * 14;
        const space = view.getUint16(record + 4);
        let hex: string | null = null;
        if (space === 7) {
          hex = labToRgbHex(
            view.getUint16(record + 6) / 100,
            view.getInt16(record + 8) / 100,
            view.getInt16(record + 10) / 100,
          );
        } else if (space === 0) {
          hex = `#${[6, 8, 10].map(channel => Math.round(view.getUint16(record + channel) / 257).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
        }
        const channelIndex = baseChannelCount + index;
        if (hex && channelIndex < channelCount) {
          spotColors.push({ name: channelNames[index] || `Canal ${index + 1}`, hex, channelIndex, opacity: 1 });
        }
      }
    }
  }
  return { spotColors };
}

export async function readPsbImageOffset(file: Blob): Promise<{ metadata: ArrayBuffer; imageOffset: number }> {
  if (file.size < 44) throw new Error('Este PSB está incompleto.');
  const header = new DataView(await file.slice(0, 30).arrayBuffer());
  if (header.getUint16(4) !== 2) throw new Error('Este arquivo não é um PSB válido.');
  const colorDataEnd = 30 + header.getUint32(26);
  if (colorDataEnd + 4 > file.size) throw new Error('Este PSB está incompleto.');
  const resourcesLength = new DataView(await file.slice(colorDataEnd, colorDataEnd + 4).arrayBuffer()).getUint32(0);
  const resourcesEnd = colorDataEnd + 4 + resourcesLength;
  if (resourcesEnd + 10 > file.size) throw new Error('Este PSB está incompleto.');
  if (resourcesEnd > MAX_PSB_METADATA_BYTES) throw new Error('Os metadados deste PSB são grandes demais para o navegador.');

  // Only the header and image resources are loaded. The potentially huge layer section is skipped.
  const metadata = await file.slice(0, resourcesEnd).arrayBuffer();
  const layerLength = new DataView(await file.slice(resourcesEnd, resourcesEnd + 8).arrayBuffer()).getBigUint64(0);
  if (layerLength > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Este PSB é grande demais para o navegador.');
  const imageOffset = resourcesEnd + 8 + Number(layerLength);
  if (imageOffset + 2 > file.size) throw new Error('Este PSB não contém imagem composta para visualização.');
  return { metadata, imageOffset };
}

function pixelsToPreview(data: Uint8ClampedArray, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Não foi possível mostrar a imagem do Photoshop.');
  const image = context.createImageData(width, height);
  image.data.set(data);
  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

export async function readIdentifierImage(file: File): Promise<IdentifierImage> {
  if (!isIdentifierImageFile(file)) {
    throw new Error('Use um arquivo JPG, PNG, WEBP, PSD ou PSB.');
  }
  if (!isPsdFile(file)) return { src: await readRaster(file), isPsd: false, format: null, spotColors: [] };

  const header = new DataView(await file.slice(0, 30).arrayBuffer());
  if (header.byteLength < 30 || String.fromCharCode(...new Uint8Array(header.buffer, 0, 4)) !== '8BPS') {
    throw new Error('Este arquivo não é um PSD ou PSB válido.');
  }
  const version = header.getUint16(4);
  if (version === 2) {
    const { metadata, imageOffset } = await readPsbImageOffset(file);
    const { spotColors } = readPsdResources(metadata);
    const rendered = await renderPsbComposite(file, spotColors, imageOffset);
    return { src: pixelsToPreview(rendered.data, rendered.width, rendered.height), isPsd: true, format: 'PSB', spotColors };
  }
  if (version !== 1) throw new Error('Esta versão de arquivo Photoshop não é compatível.');

  const buffer = await readBinary(file);
  const view = new DataView(buffer);
  const { spotColors } = readPsdResources(buffer);
  const width = view.getUint32(18);
  const height = view.getUint32(14);
  const colorMode = view.getUint16(24);
  const bitsPerChannel = view.getUint16(22);

  // Read the actual planar image data for multichannel files and large RGB files.
  if (bitsPerChannel === 8 && [1, 3, 7].includes(colorMode) &&
      (colorMode === 7 || spotColors.length > 0 || width * height > MAX_PSD_PIXELS)) {
    const rendered = await renderPsdComposite(buffer, spotColors);
    return { src: pixelsToPreview(rendered.data, rendered.width, rendered.height), isPsd: true, format: 'PSD', spotColors };
  }
  if (width * height > MAX_PSD_PIXELS || colorMode === 7) {
    throw new Error('Este PSD usa um modo de canais que ainda não pode ser renderizado.');
  }

  try {
    const { readPsd } = await import('ag-psd');
    const psd = readPsd(buffer, {
      skipLayerImageData: true,
      skipThumbnail: true,
      skipLinkedFilesData: true,
      useImageData: true,
    });
    const pixels = psd.imageData?.data;
    if (!pixels || pixels.length !== width * height * 4) throw new Error('Missing composite');

    const source = document.createElement('canvas');
    source.width = width;
    source.height = height;
    const sourceContext = source.getContext('2d');
    if (!sourceContext) throw new Error('Canvas unavailable');
    const imagePixels = new Uint8ClampedArray(pixels.length);
    imagePixels.set(pixels);
    sourceContext.putImageData(new ImageData(imagePixels, width, height), 0, 0);

    const scale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(width, height));
    if (scale === 1) return { src: source.toDataURL('image/png'), isPsd: true, format: 'PSD', spotColors };
    const preview = document.createElement('canvas');
    preview.width = Math.max(1, Math.round(width * scale));
    preview.height = Math.max(1, Math.round(height * scale));
    const previewContext = preview.getContext('2d');
    if (!previewContext) throw new Error('Canvas unavailable');
    previewContext.drawImage(source, 0, 0, preview.width, preview.height);
    return { src: preview.toDataURL('image/png'), isPsd: true, format: 'PSD', spotColors };
  } catch {
    throw new Error('Não foi possível abrir este PSD. Exporte uma cópia em PNG e tente novamente.');
  }
}
