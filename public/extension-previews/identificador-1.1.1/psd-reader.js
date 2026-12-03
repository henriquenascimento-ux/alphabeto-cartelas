"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const MAX_EDGE = 2400;
function decodePackBitsRow(bytes, start, length, output) {
    const end = start + length;
    let source = start;
    let destination = 0;
    while (source < end && destination < output.length) {
        const control = (bytes[source++] << 24) >> 24;
        if (control >= 0) {
            const count = control + 1;
            if (source + count > end || destination + count > output.length)
                throw new Error('Linha RLE inválida no PSD.');
            output.set(bytes.subarray(source, source + count), destination);
            source += count;
            destination += count;
        }
        else if (control > -128) {
            const count = 1 - control;
            if (source >= end || destination + count > output.length)
                throw new Error('Linha RLE inválida no PSD.');
            output.fill(bytes[source++], destination, destination + count);
            destination += count;
        }
    }
    if (destination !== output.length)
        throw new Error('Linha incompleta no PSD.');
}
async function renderPsdComposite(buffer, spotColors) {
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    const channels = view.getUint16(12);
    const sourceHeight = view.getUint32(14);
    const sourceWidth = view.getUint32(18);
    const depth = view.getUint16(22);
    const mode = view.getUint16(24);
    if (!channels || channels > 56 || !sourceWidth || !sourceHeight || depth !== 8 || ![1, 3, 7].includes(mode)) {
        throw new Error('Este modo de PSD não permite reconstruir a imagem dos canais.');
    }
    if (mode === 7 && !spotColors.length) {
        throw new Error('Este PSD multicanal não contém informações de cor dos canais spot.');
    }
    const colorDataEnd = 30 + view.getUint32(26);
    const resourcesEnd = colorDataEnd + 4 + view.getUint32(colorDataEnd);
    if (resourcesEnd + 6 > bytes.length)
        throw new Error('Este PSD está incompleto.');
    const imageOffset = resourcesEnd + 4 + view.getUint32(resourcesEnd);
    if (imageOffset + 2 > bytes.length)
        throw new Error('Este PSD está incompleto.');
    const compression = view.getUint16(imageOffset);
    if (![0, 1, 2, 3].includes(compression))
        throw new Error('Compressão de PSD não reconhecida.');
    const scale = Math.min(1, MAX_EDGE / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    const pixels = new Uint8ClampedArray(width * height * 4);
    pixels.fill(255);
    const sourceXs = Uint32Array.from({ length: width }, (_, x) => Math.min(sourceWidth - 1, Math.floor((x + 0.5) * sourceWidth / width)));
    const sourceYs = Uint32Array.from({ length: height }, (_, y) => Math.min(sourceHeight - 1, Math.floor((y + 0.5) * sourceHeight / height)));
    const outputYForSource = new Int32Array(sourceHeight);
    outputYForSource.fill(-1);
    sourceYs.forEach((sourceY, outputY) => { outputYForSource[sourceY] = outputY; });
    const spotByChannel = new Map(spotColors.map(color => {
        const rgb = [1, 3, 5].map(index => Number.parseInt(color.hex.slice(index, index + 2), 16));
        const alpha = Float32Array.from({ length: 256 }, (_, value) => (255 - value) / 255 * color.opacity);
        return [color.channelIndex, { rgb, alpha }];
    }));
    const baseChannels = mode === 3 ? 3 : mode === 1 ? 1 : 0;
    const needed = (channel) => channel < baseChannels || spotByChannel.has(channel);
    const applyRow = (channel, outputY, row) => {
        const spot = spotByChannel.get(channel);
        for (let x = 0; x < width; x++) {
            const value = row[sourceXs[x]];
            const pixel = (outputY * width + x) * 4;
            if (channel < baseChannels) {
                if (mode === 3)
                    pixels[pixel + channel] = value;
                else
                    pixels[pixel] = pixels[pixel + 1] = pixels[pixel + 2] = value;
            }
            else if (spot) {
                const opacity = spot.alpha[value];
                if (!opacity)
                    continue;
                const inverse = 1 - opacity;
                for (let component = 0; component < 3; component++) {
                    pixels[pixel + component] = pixels[pixel + component] * inverse + spot.rgb[component] * opacity;
                }
            }
        }
    };
    if (compression === 0) {
        const dataStart = imageOffset + 2;
        const planeSize = sourceWidth * sourceHeight;
        if (dataStart + planeSize * channels > bytes.length)
            throw new Error('Dados incompletos no PSD.');
        for (let channel = 0; channel < channels; channel++) {
            if (!needed(channel))
                continue;
            for (let y = 0; y < height; y++) {
                const rowStart = dataStart + channel * planeSize + sourceYs[y] * sourceWidth;
                applyRow(channel, y, bytes.subarray(rowStart, rowStart + sourceWidth));
            }
            await new Promise(resolve => setTimeout(resolve, 0));
        }
    }
    else if (compression === 1) {
        const rowCount = channels * sourceHeight;
        const tableStart = imageOffset + 2;
        const dataStart = tableStart + rowCount * 2;
        if (dataStart > bytes.length)
            throw new Error('Tabela RLE incompleta no PSD.');
        const rowStarts = new Uint32Array(rowCount);
        const rowLengths = new Uint16Array(rowCount);
        let cursor = dataStart;
        for (let index = 0; index < rowCount; index++) {
            rowStarts[index] = cursor;
            rowLengths[index] = view.getUint16(tableStart + index * 2);
            cursor += rowLengths[index];
            if (cursor > bytes.length)
                throw new Error('Dados RLE incompletos no PSD.');
        }
        const row = new Uint8Array(sourceWidth);
        for (let channel = 0; channel < channels; channel++) {
            if (!needed(channel))
                continue;
            for (let y = 0; y < height; y++) {
                const index = channel * sourceHeight + sourceYs[y];
                decodePackBitsRow(bytes, rowStarts[index], rowLengths[index], row);
                applyRow(channel, y, row);
            }
            await new Promise(resolve => setTimeout(resolve, 0));
        }
    }
    else {
        const compressed = buffer.slice(imageOffset + 2);
        const row = new Uint8Array(sourceWidth);
        const totalRows = channels * sourceHeight;
        let absoluteRow = 0;
        let rowPosition = 0;
        const consume = (chunk) => {
            let position = 0;
            while (position < chunk.length) {
                if (absoluteRow >= totalRows)
                    throw new Error('Dados ZIP extras no PSD.');
                const channel = Math.floor(absoluteRow / sourceHeight);
                const outputY = outputYForSource[absoluteRow % sourceHeight];
                const take = Math.min(sourceWidth - rowPosition, chunk.length - position);
                if (outputY >= 0 && needed(channel))
                    row.set(chunk.subarray(position, position + take), rowPosition);
                position += take;
                rowPosition += take;
                if (rowPosition === sourceWidth) {
                    if (outputY >= 0 && needed(channel)) {
                        if (compression === 3) {
                            for (let x = 1; x < row.length; x++)
                                row[x] = (row[x] + row[x - 1]) & 255;
                        }
                        applyRow(channel, outputY, row);
                    }
                    absoluteRow++;
                    rowPosition = 0;
                }
            }
        };
        try {
            if (typeof DecompressionStream !== 'undefined') {
                const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'));
                const reader = stream.getReader();
                try {
                    while (true) {
                        const result = await reader.read();
                        if (result.done)
                            break;
                        consume(result.value);
                    }
                }
                finally {
                    reader.releaseLock();
                }
            }
            else {
                const cepRequire = globalThis.require;
                if (!cepRequire)
                    throw new Error('Seu navegador não consegue descompactar a imagem deste PSD.');
                consume(cepRequire('zlib').inflateSync(new Uint8Array(compressed)));
            }
        }
        catch (error) {
            if (error instanceof Error && error.message.includes('não consegue descompactar'))
                throw error;
            throw new Error('Não foi possível descompactar os canais deste PSD.');
        }
        if (absoluteRow !== totalRows || rowPosition !== 0)
            throw new Error('Dados ZIP incompletos no PSD.');
    }
    return { width, height, data: pixels };
}
const RASTER_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PSD_PIXELS = 40000000;
const MAX_PREVIEW_EDGE = 3200;
function isPsdFile(file) {
    return /\.psd$/i.test(file.name) ||
        ['image/vnd.adobe.photoshop', 'application/x-photoshop', 'application/photoshop'].includes(file.type.toLowerCase());
}
function isIdentifierImageFile(file) {
    return isPsdFile(file) || RASTER_TYPES.has(file.type.toLowerCase()) ||
        /\.(jpe?g|png|webp)$/i.test(file.name);
}
function readRaster(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('Não foi possível abrir a imagem.'));
        reader.onerror = () => reject(new Error('Não foi possível abrir a imagem.'));
        reader.readAsDataURL(file);
    });
}
function readBinary(file) {
    if (typeof file.arrayBuffer === 'function')
        return file.arrayBuffer();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => reader.result instanceof ArrayBuffer
            ? resolve(reader.result)
            : reject(new Error('Não foi possível ler o PSD.'));
        reader.onerror = () => reject(new Error('Não foi possível ler o PSD.'));
        reader.readAsArrayBuffer(file);
    });
}
function labToRgbHex(l, a, b) {
    const fy = (l + 16) / 116;
    const fx = fy + a / 500;
    const fz = fy - b / 200;
    const inverse = (value) => value ** 3 > 0.008856451679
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
function readPsdResources(buffer) {
    const view = new DataView(buffer);
    if (view.byteLength < 34 || String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== '8BPS') {
        throw new Error('Este arquivo não é um PSD válido.');
    }
    if (view.getUint16(4) !== 1)
        throw new Error('Este arquivo PSD não é compatível.');
    const colorDataEnd = 30 + view.getUint32(26);
    if (colorDataEnd + 4 > view.byteLength)
        throw new Error('Este PSD está incompleto.');
    const resourcesEnd = colorDataEnd + 4 + view.getUint32(colorDataEnd);
    if (resourcesEnd > view.byteLength)
        throw new Error('Este PSD está incompleto.');
    let channelNames = [];
    let spotDataOffset = -1;
    let spotDataSize = 0;
    let displayDataOffset = -1;
    let displayDataSize = 0;
    let offset = colorDataEnd + 4;
    while (offset + 12 <= resourcesEnd) {
        const signature = String.fromCharCode(...new Uint8Array(buffer, offset, 4));
        if (signature !== '8BIM')
            break;
        const id = view.getUint16(offset + 4);
        const nameLength = view.getUint8(offset + 6);
        const nameBytes = Math.max(2, 1 + nameLength + ((1 + nameLength) % 2));
        const lengthOffset = offset + 6 + nameBytes;
        if (lengthOffset + 4 > resourcesEnd)
            break;
        const size = view.getUint32(lengthOffset);
        const dataOffset = lengthOffset + 4;
        if (dataOffset + size > resourcesEnd)
            break;
        if (id === 1006) {
            const names = [];
            let cursor = dataOffset;
            while (cursor < dataOffset + size) {
                const count = view.getUint8(cursor++);
                if (cursor + count > dataOffset + size)
                    break;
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
    const spotColors = [];
    // DisplayInfo marks each channel's kind. Only kind 2 is a spot channel.
    if (displayDataOffset >= 0) {
        const count = Math.floor((displayDataSize - 4) / 13);
        for (let index = 0; index < count; index++) {
            const record = displayDataOffset + 4 + index * 13;
            const space = view.getUint16(record);
            let hex = null;
            if (space === 0) {
                hex = `#${[2, 4, 6].map(channel => Math.round(view.getUint16(record + channel) / 257).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
            }
            else if (space === 1) {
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
            }
            else if (space === 7) {
                hex = labToRgbHex(view.getUint16(record + 2) / 100, view.getInt16(record + 4) / 100, view.getInt16(record + 6) / 100);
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
                let hex = null;
                if (space === 7) {
                    hex = labToRgbHex(view.getUint16(record + 6) / 100, view.getInt16(record + 8) / 100, view.getInt16(record + 10) / 100);
                }
                else if (space === 0) {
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
async function readIdentifierImage(file) {
    if (!isIdentifierImageFile(file)) {
        throw new Error('Use um arquivo JPG, PNG, WEBP ou PSD.');
    }
    if (!isPsdFile(file))
        return { src: await readRaster(file), isPsd: false, spotColors: [] };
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
        const canvas = document.createElement('canvas');
        canvas.width = rendered.width;
        canvas.height = rendered.height;
        const context = canvas.getContext('2d');
        if (!context)
            throw new Error('Não foi possível mostrar a imagem do PSD.');
        const image = context.createImageData(rendered.width, rendered.height);
        image.data.set(rendered.data);
        context.putImageData(image, 0, 0);
        return { src: canvas.toDataURL('image/png'), isPsd: true, spotColors };
    }
    throw new Error('Este modo de PSD não pode ser aberto na extensão.');
}
window.AlphaPsdReader = readIdentifierImage;
