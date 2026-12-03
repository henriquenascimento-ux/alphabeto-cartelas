import { readIdentifierImage } from './identifierImage';
import { loadIndustrialImage } from './industrialFichaRender';
import type { ImageProgress } from './industrialImageFile';

export const INDUSTRIAL_IMAGE_ACCEPT = '.png,.jpg,.jpeg,.webp,.psd,.psb,.tif,.tiff,.pdf';
export interface IndustrialImageInfo { originalBytes: number; outputBytes: number; width: number; height: number; }
export interface IndustrialImageOptions {
  trimMargins?: boolean;
  onProgress?: ImageProgress;
  onComplete?: (info: IndustrialImageInfo) => void;
  signal?: AbortSignal;
}
const checkCanceled = (signal?: AbortSignal) => { if (signal?.aborted) throw new DOMException('Conversão cancelada.', 'AbortError'); };
export async function compactPng(canvas: HTMLCanvasElement, options: IndustrialImageOptions, originalBytes: number): Promise<string> {
  options.onProgress?.('Comprimindo a imagem PNG');
  let output = canvas;
  while (true) {
    checkCanceled(options.signal);
    const blob = await new Promise<Blob>((resolve, reject) => output.toBlob(blob => blob ? resolve(blob) : reject(new Error('Não foi possível comprimir a imagem.')), 'image/png'));
    checkCanceled(options.signal);
    if (blob.size <= 4 * 1024 * 1024) {
      const src = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Não foi possível preparar o PNG.')); reader.readAsDataURL(blob);
      });
      options.onComplete?.({ originalBytes, outputBytes: blob.size, width: output.width, height: output.height });
      return src;
    }
    const reduced = document.createElement('canvas');
    reduced.width = Math.max(1, Math.floor(output.width * 0.8)); reduced.height = Math.max(1, Math.floor(output.height * 0.8));
    const context = reduced.getContext('2d'); if (!context) throw new Error('Não foi possível reduzir a imagem.');
    context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high';
    context.drawImage(output, 0, 0, reduced.width, reduced.height); output = reduced;
  }
}
export async function readIndustrialFichaImage(file: File, options: IndustrialImageOptions = {}): Promise<string> {
  checkCanceled(options.signal);
  let source: string;
  let image: HTMLImageElement | HTMLCanvasElement;
  const professional = /\.(psd|psb|tiff?)$/i.test(file.name) || /image\/(tiff|vnd.adobe.photoshop)/i.test(file.type);
  if (professional) {
    const { readProfessionalImage } = await import('./industrialImageWorker');
    const pixels = await readProfessionalImage(file, options.onProgress, options.signal);
    const decoded = document.createElement('canvas'); decoded.width = pixels.width; decoded.height = pixels.height;
    const context = decoded.getContext('2d'); if (!context) throw new Error('Não foi possível preparar a imagem convertida.');
    const data = context.createImageData(pixels.width, pixels.height); data.data.set(pixels.data); context.putImageData(data, 0, 0);
    image = decoded;
  } else if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    options.onProgress?.('Convertendo a primeira página do PDF');
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = '/assets/pdfjs/pdf.worker.min.mjs';
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), useSystemFonts: true, standardFontDataUrl: '/assets/pdfjs/standard_fonts/', cMapUrl: '/assets/pdfjs/cmaps/', cMapPacked: true, wasmUrl: '/assets/pdfjs/wasm/' });
    try {
      const pdf = await task.promise; const page = await pdf.getPage(1); const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(3, 3200 / Math.max(base.width, base.height)) });
      const canvas = document.createElement('canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      const c = canvas.getContext('2d'); if (!c) throw new Error('Não foi possível preparar o PDF.');
      await page.render({ canvas, canvasContext: c, viewport, background: '#ffffff' }).promise;
      source = canvas.toDataURL('image/png');
    } finally { await task.destroy(); }
    image = await loadIndustrialImage(source);
  } else {
    options.onProgress?.('Preparando a imagem');
    source = (await readIdentifierImage(file)).src;
    image = await loadIndustrialImage(source);
  }
  checkCanceled(options.signal);
  const scale = Math.min(1, 3200 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas'); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
  const c = canvas.getContext('2d'); if (!c) throw new Error('Não foi possível preparar a imagem.');
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); c.drawImage(image, 0, 0, canvas.width, canvas.height);
  if (options.trimMargins === false) return compactPng(canvas, options, file.size);
  // The original ficha renderer trims uniform print margins; do the same once on import.
  const scan = document.createElement('canvas'); const scanScale = Math.min(1, 600 / Math.max(canvas.width, canvas.height));
  scan.width = Math.max(1, Math.round(canvas.width * scanScale)); scan.height = Math.max(1, Math.round(canvas.height * scanScale));
  const sc = scan.getContext('2d', { willReadFrequently: true })!; sc.drawImage(canvas, 0, 0, scan.width, scan.height);
  const pixels = sc.getImageData(0, 0, scan.width, scan.height).data; let left = scan.width, right = -1, top = scan.height, bottom = -1;
  for (let y = 0; y < scan.height; y++) for (let x = 0; x < scan.width; x++) {
    const i = (y * scan.width + x) * 4;
    if (Math.abs(pixels[i] - pixels[0]) + Math.abs(pixels[i+1] - pixels[1]) + Math.abs(pixels[i+2] - pixels[2]) > 12) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  }
  if (right > left && bottom > top) {
    const padding = 3; const x = Math.max(0, Math.floor((left - padding) / scanScale)); const y = Math.max(0, Math.floor((top - padding) / scanScale));
    const w = Math.min(canvas.width - x, Math.ceil((right - left + padding * 2 + 1) / scanScale)); const h = Math.min(canvas.height - y, Math.ceil((bottom - top + padding * 2 + 1) / scanScale));
    const cropped = document.createElement('canvas'); cropped.width = w; cropped.height = h; cropped.getContext('2d')!.drawImage(canvas, x, y, w, h, 0, 0, w, h);
    return compactPng(cropped, options, file.size);
  }
  return compactPng(canvas, options, file.size);
}
