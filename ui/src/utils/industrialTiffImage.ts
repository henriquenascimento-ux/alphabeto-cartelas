import { readFileRange, previewDimensions, type ImageProgress, type IndustrialPixels } from './industrialImageFile';
import type { IFD } from 'utif2';

type Tags = Record<string, number[]>;
const TIFF_TAGS = new Set([256,257,258,259,262,266,273,274,277,278,279,284,292,293,317,320,322,323,324,325,338,339,347]);

async function readTiffTags(file: Blob): Promise<{ tags: Tags; littleEndian: boolean }> {
  const head = new DataView(await readFileRange(file, 0, Math.min(16, file.size)));
  if (head.byteLength < 8 || ![0x4949, 0x4d4d].includes(head.getUint16(0))) throw new Error('Este TIFF não é válido.');
  const le = head.getUint16(0) === 0x4949, version = head.getUint16(2, le), big = version === 43;
  if (version !== 42 && (!big || head.byteLength < 16 || head.getUint16(4, le) !== 8 || head.getUint16(6, le) !== 0)) throw new Error('Este TIFF não é compatível.');
  const integer = (view: DataView, offset: number, wide: boolean) => {
    const n = wide ? Number(view.getBigUint64(offset, le)) : view.getUint32(offset, le);
    if (!Number.isSafeInteger(n)) throw new Error('Este TIFF contém um endereço inválido.');
    return n;
  };
  const offset = integer(head, big ? 8 : 4, big), countBytes = big ? 8 : 2, entryBytes = big ? 20 : 12, inlineBytes = big ? 8 : 4;
  const countView = new DataView(await readFileRange(file, offset, countBytes));
  const count = big ? integer(countView, 0, true) : countView.getUint16(0, le);
  if (count > 4096) throw new Error('Este TIFF contém metadados demais.');
  const entries = new DataView(await readFileRange(file, offset + countBytes, count * entryBytes));
  const tags: Tags = {};
  for (let i = 0; i < count; i++) {
    const at = i * entryBytes, tag = entries.getUint16(at, le);
    if (!TIFF_TAGS.has(tag)) continue; // Skip Photoshop layers, XMP and other large private data.
    const type = entries.getUint16(at + 2, le), size = ({1:1,3:2,4:4,16:8,18:8} as Record<number, number>)[type];
    if (!size) throw new Error('Este TIFF contém metadados de imagem incompatíveis.');
    const length = integer(entries, at + 4, big), bytes = length * size;
    if (bytes > 8 * 1024 * 1024) throw new Error('A tabela de blocos deste TIFF é grande demais.');
    const valueAt = at + (big ? 12 : 8);
    const data = bytes <= inlineBytes ? new DataView(entries.buffer, entries.byteOffset + valueAt, bytes)
      : new DataView(await readFileRange(file, integer(entries, valueAt, big), bytes));
    tags[`t${tag}`] = Array.from({ length }, (_, j) => size === 1 ? data.getUint8(j) : size === 2 ? data.getUint16(j * 2, le) : integer(data, j * size, size === 8));
  }
  return { tags, littleEndian: le };
}

function orient(image: IndustrialPixels, orientation: number): IndustrialPixels {
  if (orientation === 1) return image;
  if (orientation < 1 || orientation > 8) throw new Error('A orientação deste TIFF é inválida.');
  const { width: w, height: h, data } = image;
  const width = orientation >= 5 ? h : w, height = orientation >= 5 ? w : h;
  const output = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [dx, dy] = orientation === 2 ? [w-1-x,y] : orientation === 3 ? [w-1-x,h-1-y] : orientation === 4 ? [x,h-1-y]
      : orientation === 5 ? [y,x] : orientation === 6 ? [h-1-y,x] : orientation === 7 ? [h-1-y,w-1-x] : [y,w-1-x];
    output.set(data.subarray((y*w+x)*4, (y*w+x)*4+4), (dy*width+dx)*4);
  }
  return { width, height, data: output };
}

export async function readIndustrialTiff(file: Blob, progress?: ImageProgress): Promise<IndustrialPixels> {
  progress?.('Lendo os blocos da imagem TIFF');
  const { tags, littleEndian } = await readTiffTags(file);
  const sourceWidth = tags.t256?.[0], sourceHeight = tags.t257?.[0];
  const { width, height } = previewDimensions(sourceWidth, sourceHeight);
  const compression = tags.t259?.[0] ?? 1, mode = tags.t262?.[0] ?? 2;
  const bits = tags.t258?.[0] ?? 1, channels = tags.t277?.[0] ?? (mode === 2 ? 3 : 1);
  if ((tags.t284?.[0] ?? 1) !== 1) throw new Error('Este TIFF tem canais separados (planar). Salve uma cópia TIFF com canais intercalados para a conversão automática.');
  if (![1,2,3,4,5,7,8,32946,32773].includes(compression) || ![0,1,2,3,5].includes(mode) || ![1,2,4,8,16].includes(bits) || (mode === 5 && bits !== 8) || (tags.t339?.[0] ?? 1) !== 1 || (tags.t317?.[0] ?? 1) > 2) {
    throw new Error('A compressão ou o modo de cor deste TIFF ainda não permite conversão automática.');
  }
  if (tags.t258?.some(value => value !== bits) || channels < 1 || channels > 8) throw new Error('Os canais deste TIFF não são compatíveis.');
  const supportedBits: Record<number, number[]> = { 0:[1,4,8,16], 1:[1,2,8,16], 2:[8,16], 3:[1,2,4,8], 5:[8] };
  if (!supportedBits[mode].includes(bits) || (mode === 2 && channels < 3) || (mode === 5 && channels < 4) || (mode === 3 && !tags.t320)) throw new Error('Os canais de cor deste TIFF não são compatíveis.');
  const module = await import('utif2'); const UTIF = module.default ?? module;
  const data = new Uint8ClampedArray(width * height * 4);
  const xs = Array.from({length:width}, (_,x) => Math.min(sourceWidth-1, Math.floor((x+0.5)*sourceWidth/width)));
  const ys = Array.from({length:height}, (_,y) => Math.min(sourceHeight-1, Math.floor((y+0.5)*sourceHeight/height)));
  const tiled = Boolean(tags.t322), blockWidth = tiled ? tags.t322[0] : sourceWidth;
  const blockHeight = tiled ? tags.t323?.[0] : Math.min(tags.t278?.[0] ?? sourceHeight, sourceHeight);
  if (!blockWidth || !blockHeight || blockWidth > 300000 || blockHeight > 300000) throw new Error('Este TIFF contém blocos inválidos.');
  const offsets = tiled ? tags.t324 : tags.t273, lengths = tiled ? tags.t325 : tags.t279;
  const across = Math.ceil(sourceWidth/blockWidth), down = Math.ceil(sourceHeight/blockHeight);
  if (!offsets || offsets.length < across*down || (compression !== 1 && (!lengths || lengths.length < across*down))) throw new Error('A tabela de blocos deste TIFF está incompleta.');
  const rowBytes = Math.ceil(blockWidth * channels * bits / 8);
  let completed = 0, lastProgress = -1;
  const decode = async (offset: number, length: number, w: number, h: number) => {
    if (length > 128*1024*1024 || w*h*channels*bits/8 > 128*1024*1024 || w*h > 32_000_000) {
      throw new Error('Um bloco comprimido deste TIFF excede a memória disponível. Salve o TIFF com blocos menores e tente novamente.');
    }
    const chunk = new Uint8Array(await readFileRange(file, offset, length));
    const bytes = new Uint8Array(chunk.length+8); bytes[0] = bytes[1] = littleEndian ? 73 : 77; bytes.set(chunk,8);
    // decodeImage populates data/width/height; initializing data here makes UTIF skip decoding.
    const frame = { ...tags, t256:[w], t257:[h], t273:[8], t278:[h], t279:[chunk.length] } as unknown as Tags & IFD;
    delete frame.t322; delete frame.t323; delete frame.t324; delete frame.t325;
    UTIF.decodeImage(bytes.buffer, frame);
    // UTIF's CMYK conversion refers to window, unavailable inside a worker.
    if (mode === 5) {
      const pixels = (frame as typeof frame & {data: Uint8Array}).data;
      const rgba = new Uint8Array(w*h*4);
      for(let i=0;i<w*h;i++) {
        const p=i*channels, q=i*4, k=(255-pixels[p+3])/255;
        for(let c=0;c<3;c++) rgba[q+c]=Math.round((255-pixels[p+c])*k);
        rgba[q+3]=channels>4 ? pixels[p+4] : 255;
      }
      return rgba;
    }
    const rgba = UTIF.toRGBA8(frame);
    if (mode === 2 && channels === 4 && tags.t338?.[0] === 1) {
      for (let i=0;i<rgba.length;i+=4) if(rgba[i+3]>0 && rgba[i+3]<255) {
        for(let c=0;c<3;c++) rgba[i+c]=Math.min(255,Math.round(rgba[i+c]*255/rgba[i+3]));
      }
    }
    return rgba;
  };
  for (let by=0;by<down;by++) {
    const top=by*blockHeight, h=tiled ? blockHeight : Math.min(blockHeight,sourceHeight-top);
    const outputYs=ys.map((sy,y)=>({sy,y})).filter(p=>p.sy>=top && p.sy<top+h);
    if (!outputYs.length) continue;
    for(let bx=0;bx<across;bx++) {
      const left=bx*blockWidth, index=by*across+bx;
      const outputXs=xs.map((sx,x)=>({sx,x})).filter(p=>p.sx>=left && p.sx<left+blockWidth);
      if(!outputXs.length) continue;
      // An uncompressed, single-strip TIFF may contain billions of pixels.
      // Read only the sampled rows rather than allocating that whole strip.
      if (compression===1 && (tags.t317?.[0] ?? 1) === 1) {
        if (offsets[index]+rowBytes*h>file.size) throw new Error('Os pixels deste TIFF estão incompletos.');
        for(const {sy,y} of outputYs) {
          const rgba=await decode(offsets[index]+(sy-top)*rowBytes,rowBytes,blockWidth,1);
          for(const {sx,x} of outputXs) data.set(rgba.subarray((sx-left)*4,(sx-left)*4+4),(y*width+x)*4);
        }
      } else {
        const rgba=await decode(offsets[index],lengths[index],blockWidth,h);
        for(const {sy,y} of outputYs) for(const {sx,x} of outputXs) {
          const p=((sy-top)*blockWidth+sx-left)*4; data.set(rgba.subarray(p,p+4),(y*width+x)*4);
        }
      }
      completed++;
      const percent = Math.min(99, Math.round((by*across+bx+1)/(across*down)*100));
      if (percent !== lastProgress) { progress?.(`Convertendo TIFF: ${percent}%`); lastProgress = percent; }
    }
  }
  if(!completed) throw new Error('Este TIFF não contém uma imagem para visualização.');
  return orient({width,height,data},tags.t274?.[0] ?? 1);
}
