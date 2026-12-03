import type { SpotColor } from './identifierImage';

const MAX_EDGE = 2400;

export interface PsdPixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

interface CompositeLayout {
  channels: number;
  sourceHeight: number;
  sourceWidth: number;
  depth: number;
  mode: number;
  imageOffset: number;
  isPsb: boolean;
}

function decodePackBitsRow(bytes: Uint8Array, start: number, length: number, output: Uint8Array): void {
  const end = start + length;
  let source = start;
  let destination = 0;
  while (source < end && destination < output.length) {
    const control = (bytes[source++] << 24) >> 24;
    if (control >= 0) {
      const count = control + 1;
      if (source + count > end || destination + count > output.length) throw new Error('Linha RLE inválida no PSD.');
      output.set(bytes.subarray(source, source + count), destination);
      source += count;
      destination += count;
    } else if (control > -128) {
      const count = 1 - control;
      if (source >= end || destination + count > output.length) throw new Error('Linha RLE inválida no PSD.');
      output.fill(bytes[source++], destination, destination + count);
      destination += count;
    }
  }
  if (destination !== output.length) throw new Error('Linha incompleta no PSD.');
}

export async function renderPsdComposite(buffer: ArrayBuffer, spotColors: SpotColor[]): Promise<PsdPixels> {
  const view = new DataView(buffer);
  const colorDataEnd = 30 + view.getUint32(26);
  if (colorDataEnd + 4 > buffer.byteLength) throw new Error('Este PSD está incompleto.');
  const resourcesEnd = colorDataEnd + 4 + view.getUint32(colorDataEnd);
  if (resourcesEnd + 6 > buffer.byteLength) throw new Error('Este PSD está incompleto.');
  const imageOffset = resourcesEnd + 4 + view.getUint32(resourcesEnd);
  return renderComposite(buffer, spotColors, {
    channels: view.getUint16(12), sourceHeight: view.getUint32(14), sourceWidth: view.getUint32(18),
    depth: view.getUint16(22), mode: view.getUint16(24), imageOffset, isPsb: false,
  });
}

// The PSB's 64-bit layer section can be skipped without loading the whole file into memory.
export async function renderPsbComposite(file: Blob, spotColors: SpotColor[], imageOffset: number): Promise<PsdPixels> {
  const header = new DataView(await file.slice(0, 30).arrayBuffer());
  return renderComposite(file, spotColors, {
    channels: header.getUint16(12), sourceHeight: header.getUint32(14), sourceWidth: header.getUint32(18),
    depth: header.getUint16(22), mode: header.getUint16(24), imageOffset, isPsb: true,
  });
}

export async function renderComposite(source: ArrayBuffer | Blob, spotColors: SpotColor[], layout: CompositeLayout,
  options: { scale?: number; maxEdge?: number; hasAlpha?: boolean; progress?: (message: string) => void } = {}): Promise<PsdPixels> {
  const { channels, sourceHeight, sourceWidth, depth, mode, imageOffset, isPsb } = layout;
  const format = isPsb ? 'PSB' : 'PSD';
  const bytes = source instanceof ArrayBuffer ? new Uint8Array(source) : null;
  const size = bytes?.byteLength ?? (source as Blob).size;
  const readRange = async (start: number, length: number): Promise<Uint8Array> => {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) || start < 0 || length < 0 || start + length > size) {
      throw new Error(`Dados incompletos no ${format}.`);
    }
    return bytes ? bytes.subarray(start, start + length)
      : new Uint8Array(await (source as Blob).slice(start, start + length).arrayBuffer());
  };
  if (!channels || channels > 56 || !sourceWidth || !sourceHeight || sourceWidth > 300000 || sourceHeight > 300000 || ![8, 16].includes(depth) || ![1, 3, 4, 7].includes(mode)) {
    throw new Error(`Este modo de ${format} ainda não permite conversão automática (RGB, CMYK, cinza ou multicanal de 8/16 bits).`);
  }
  if (mode === 7 && !spotColors.length) {
    throw new Error(`Este ${format} multicanal não contém informações de cor dos canais spot.`);
  }
  const compressionBytes = await readRange(imageOffset, 2);
  const compression = new DataView(compressionBytes.buffer, compressionBytes.byteOffset, 2).getUint16(0);
  if (![0, 1, 2, 3].includes(compression)) throw new Error(`Compressão de ${format} não reconhecida.`);

  const scale = Math.min(options.scale ?? 1, (options.maxEdge ?? MAX_EDGE) / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const pixels = new Uint8ClampedArray(width * height * 4);
  pixels.fill(255);
  const sourceXs = Uint32Array.from({ length: width }, (_, x) =>
    Math.min(sourceWidth - 1, Math.floor((x + 0.5) * sourceWidth / width)));
  const sourceYs = Uint32Array.from({ length: height }, (_, y) =>
    Math.min(sourceHeight - 1, Math.floor((y + 0.5) * sourceHeight / height)));
  const outputYForSource = new Int32Array(sourceHeight);
  outputYForSource.fill(-1);
  sourceYs.forEach((sourceY, outputY) => { outputYForSource[sourceY] = outputY; });

  const spotByChannel = new Map(spotColors.map(color => {
    const rgb = [1, 3, 5].map(index => Number.parseInt(color.hex.slice(index, index + 2), 16));
    // DisplayInfo opacity controls Photoshop's channel overlay, not the ink coverage.
    // Many separations store zero there while the actual spot pixels contain the art.
    const alpha = Float32Array.from({ length: 256 }, (_, value) => (255 - value) / 255);
    return [color.channelIndex, { rgb, alpha }] as const;
  }));
  const baseChannels = mode === 3 ? 3 : mode === 4 ? 4 : mode === 1 ? 1 : 0;
  if (channels < baseChannels) throw new Error(`Canais incompletos no ${format}.`);
  const alphaChannel = options.hasAlpha ? baseChannels : -1;
  const needed = (channel: number) => channel < baseChannels || spotByChannel.has(channel) || channel === alphaChannel;
  const rowBytes = sourceWidth * (depth / 8);

  const applyRow = (channel: number, outputY: number, row: Uint8Array) => {
    const spot = spotByChannel.get(channel);
    for (let x = 0; x < width; x++) {
      const sx = sourceXs[x] * (depth / 8);
      const value = depth === 8 ? row[sx] : Math.round(((row[sx] << 8) | row[sx + 1]) / 257);
      const pixel = (outputY * width + x) * 4;
      if (channel < baseChannels) {
        if (mode === 3) pixels[pixel + channel] = value;
        else if (mode === 4) {
          // Photoshop stores inverted CMYK composite samples.
          if (channel < 3) pixels[pixel + channel] = value;
          else for (let c = 0; c < 3; c++) pixels[pixel + c] = Math.round(pixels[pixel + c] * value / 255);
        }
        else pixels[pixel] = pixels[pixel + 1] = pixels[pixel + 2] = value;
      } else if (channel === alphaChannel) {
        pixels[pixel + 3] = value;
      } else if (spot) {
        const opacity = spot.alpha[value];
        if (!opacity) continue;
        const inverse = 1 - opacity;
        for (let component = 0; component < 3; component++) {
          pixels[pixel + component] = pixels[pixel + component] * inverse + spot.rgb[component] * opacity;
        }
      }
    }
  };

  if (compression === 0) {
    const dataStart = imageOffset + 2;
    const planeSize = rowBytes * sourceHeight;
    if (dataStart + planeSize * channels > size) throw new Error(`Dados incompletos no ${format}.`);
    for (let channel = 0; channel < channels; channel++) {
      if (!needed(channel)) continue;
      for (let y = 0; y < height; y++) {
        const rowStart = dataStart + channel * planeSize + sourceYs[y] * rowBytes;
        applyRow(channel, y, await readRange(rowStart, rowBytes));
      }
      options.progress?.(`Convertendo ${format}: canal ${channel + 1} de ${channels}`);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  } else if (compression === 1) {
    const rowCount = channels * sourceHeight;
    const tableStart = imageOffset + 2;
    const entrySize = isPsb ? 4 : 2;
    const dataStart = tableStart + rowCount * entrySize;
    if (dataStart > size) throw new Error(`Tabela RLE incompleta no ${format}.`);
    const tableBytes = await readRange(tableStart, rowCount * entrySize);
    const table = new DataView(tableBytes.buffer, tableBytes.byteOffset, tableBytes.byteLength);
    const rowStarts = new Float64Array(rowCount);
    const rowLengths = new Uint32Array(rowCount);
    let cursor = dataStart;
    for (let index = 0; index < rowCount; index++) {
      rowStarts[index] = cursor;
      rowLengths[index] = isPsb ? table.getUint32(index * 4) : table.getUint16(index * 2);
      cursor += rowLengths[index];
      if (cursor > size) throw new Error(`Dados RLE incompletos no ${format}.`);
    }
    const row = new Uint8Array(rowBytes);
    for (let channel = 0; channel < channels; channel++) {
      if (!needed(channel)) continue;
      for (let y = 0; y < height; y++) {
        const index = channel * sourceHeight + sourceYs[y];
        const encoded = await readRange(rowStarts[index], rowLengths[index]);
        decodePackBitsRow(encoded, 0, encoded.length, row);
        applyRow(channel, y, row);
      }
      options.progress?.(`Convertendo ${format}: canal ${channel + 1} de ${channels}`);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  } else {
    const compressed = bytes ? new Blob([source.slice(imageOffset + 2)]) : (source as Blob).slice(imageOffset + 2);
    const row = new Uint8Array(rowBytes);
    const totalRows = channels * sourceHeight;
    let absoluteRow = 0;
    let rowPosition = 0;
    const consume = (chunk: Uint8Array) => {
        let position = 0;
        while (position < chunk.length) {
          if (absoluteRow >= totalRows) throw new Error('Dados ZIP extras no PSD.');
          const channel = Math.floor(absoluteRow / sourceHeight);
          const outputY = outputYForSource[absoluteRow % sourceHeight];
          const take = Math.min(rowBytes - rowPosition, chunk.length - position);
          if (outputY >= 0 && needed(channel)) row.set(chunk.subarray(position, position + take), rowPosition);
          position += take;
          rowPosition += take;
          if (rowPosition === rowBytes) {
            if (outputY >= 0 && needed(channel)) {
              if (compression === 3) {
                if (depth === 8) for (let x = 1; x < row.length; x++) row[x] = (row[x] + row[x - 1]) & 255;
                else for (let x = 2; x < row.length; x += 2) {
                  const value = (((row[x] << 8) | row[x + 1]) + ((row[x - 2] << 8) | row[x - 1])) & 65535;
                  row[x] = value >> 8; row[x + 1] = value & 255;
                }
              }
              applyRow(channel, outputY, row);
            }
            absoluteRow++;
            if (absoluteRow % sourceHeight === 0) options.progress?.(`Convertendo ${format}: canal ${absoluteRow / sourceHeight} de ${channels}`);
            rowPosition = 0;
          }
        }
    };
    try {
      if (typeof DecompressionStream !== 'undefined') {
        const stream = compressed.stream().pipeThrough(new DecompressionStream('deflate'));
        const reader = stream.getReader();
        try {
          while (true) {
            const result = await reader.read();
            if (result.done) break;
            consume(result.value);
          }
        } finally {
          reader.releaseLock();
        }
      } else {
        const cepRequire = (globalThis as typeof globalThis & { require?: (name: string) => { inflateSync: (data: Uint8Array) => Uint8Array } }).require;
        if (!cepRequire) throw new Error(`Seu navegador não consegue descompactar a imagem deste ${format}.`);
        consume(cepRequire('zlib').inflateSync(new Uint8Array(await compressed.arrayBuffer())));
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('não consegue descompactar')) throw error;
      throw new Error(`Não foi possível descompactar os canais deste ${format}.`);
    }
    if (absoluteRow !== totalRows || rowPosition !== 0) throw new Error(`Dados ZIP incompletos no ${format}.`);
  }
  return { width, height, data: pixels };
}
