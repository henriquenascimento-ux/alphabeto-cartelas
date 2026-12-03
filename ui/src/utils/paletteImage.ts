import { zipSync } from 'fflate';

export type PaletteImageFormat = 'png' | 'jpg';
const DPI = 300;
const PNG_DENSITY_TAG = 0x70485973; // pHYs

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngWithDensity(bytes: Uint8Array): Blob {
  const density = new Uint8Array(21);
  const view = new DataView(density.buffer);
  const pixelsPerMeter = Math.round(DPI / 0.0254);
  view.setUint32(0, 9);
  view.setUint32(4, PNG_DENSITY_TAG);
  view.setUint32(8, pixelsPerMeter);
  view.setUint32(12, pixelsPerMeter);
  view.setUint8(16, 1); // unit: meter
  view.setUint32(17, crc32(density.subarray(4, 17)));

  const png = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const afterHeader = 8 + 12 + png.getUint32(8);
  for (let offset = afterHeader; offset + 12 <= bytes.length;) {
    const length = png.getUint32(offset);
    const tag = png.getUint32(offset + 4);
    const next = offset + length + 12;
    if (tag === PNG_DENSITY_TAG) {
      return new Blob([bytes.slice(0, offset), density, bytes.slice(next)], { type: 'image/png' });
    }
    if (tag === 0x49444154) break; // IDAT
    offset = next;
  }
  return new Blob([bytes.slice(0, afterHeader), density, bytes.slice(afterHeader)], { type: 'image/png' });
}

function jpegWithDensity(bytes: Uint8Array): Blob {
  const jpeg = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 20 && jpeg.getUint16(2) === 0xffe0 && jpeg.getUint32(6) === 0x4a464946 && bytes[10] === 0) {
    jpeg.setUint8(13, 1); // unit: inch
    jpeg.setUint16(14, DPI);
    jpeg.setUint16(16, DPI);
    return new Blob([bytes.slice()], { type: 'image/jpeg' });
  }

  // Some canvas encoders omit JFIF. Add its density header after SOI.
  const jfif = Uint8Array.of(0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1,
    DPI >>> 8, DPI & 0xff, DPI >>> 8, DPI & 0xff, 0, 0);
  return new Blob([bytes.slice(0, 2), jfif, bytes.slice(2)], { type: 'image/jpeg' });
}

async function encodePage(canvas: HTMLCanvasElement, format: PaletteImageFormat): Promise<Blob> {
  const type = format === 'png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => {
      if (result?.type === type) resolve(result);
      else reject(new Error(`Não foi possível gerar a imagem em ${format.toUpperCase()}.`));
    }, type, 1);
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return format === 'png' ? pngWithDensity(bytes) : jpegWithDensity(bytes);
}

export async function renderPaletteImages(pdf: Blob, format: PaletteImageFormat, basename: string, options: {
  pagePaths?: readonly string[];
  onPage?: (page: number, total: number) => void;
} = {}): Promise<{ blob: Blob; filename: string }> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/assets/pdfjs/pdf.worker.min.mjs';
  const task = pdfjs.getDocument({
    data: new Uint8Array(await pdf.arrayBuffer()),
    useSystemFonts: true,
    standardFontDataUrl: '/assets/pdfjs/standard_fonts/',
  });

  try {
    const documentPdf = await task.promise;
    const { pagePaths } = options;
    if (documentPdf.numPages !== (pagePaths?.length ?? 1)) {
      throw new Error('A lista de cartelas não corresponde às páginas do PDF.');
    }
    const pages: Record<string, Uint8Array> = {};
    for (let index = 1; index <= documentPdf.numPages; index++) {
      options.onPage?.(index, documentPdf.numPages);
      const page = await documentPdf.getPage(index);
      const viewport = page.getViewport({ scale: DPI / 72 });
      const canvas = document.createElement('canvas');
      try {
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Não foi possível preparar a imagem da cartela.');
        await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;
        const blob = await encodePage(canvas, format);
        if (!pagePaths) return { blob, filename: `${basename}.${format}` };
        pages[`${pagePaths[index - 1]}.${format}`] = new Uint8Array(await blob.arrayBuffer());
      } finally {
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
      }
    }
    const archive = zipSync(pages, { level: 0 });
    return { blob: new Blob([archive.slice()], { type: 'application/zip' }), filename: `${basename}_${format}.zip` };
  } finally {
    await task.destroy();
  }
}
