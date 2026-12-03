import { createIndustrialProject, MAX_INDUSTRIAL_PDF_PAGES, parseIndustrialProject, updateIndustrialField, type IndustrialProject } from './industrialFicha';
import { compactPng, type IndustrialImageOptions } from './industrialFichaImage';

/** Import the complete sheet, preserving its own header, margins and page order. */
export async function readIndustrialFichaPdf(file: File, options: IndustrialImageOptions = {}): Promise<IndustrialProject> {
  const canceled = () => { if (options.signal?.aborted) throw new DOMException('Importação cancelada.', 'AbortError'); };
  canceled();
  if (!file.size || file.size > 100 * 1024 * 1024) throw new Error('Use um PDF de até 100 MB.');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/assets/pdfjs/pdf.worker.min.mjs';
  canceled();
  const data = new Uint8Array(await file.arrayBuffer());
  canceled();
  const task = pdfjs.getDocument({ data, useSystemFonts: true, standardFontDataUrl: '/assets/pdfjs/standard_fonts/', cMapUrl: '/assets/pdfjs/cmaps/', cMapPacked: true, wasmUrl: '/assets/pdfjs/wasm/' });
  const abort = () => { void task.destroy().catch(() => {}); };
  options.signal?.addEventListener('abort', abort, { once: true });
  try {
    const pdf = await task.promise;
    if (pdf.numPages < 1 || pdf.numPages > MAX_INDUSTRIAL_PDF_PAGES) throw new Error(`Use um PDF com 1 a ${MAX_INDUSTRIAL_PDF_PAGES} páginas. Nenhuma página foi importada.`);
    const pages: NonNullable<IndustrialProject['imported_pdf']>['pages'] = [];
    let total = 0;
    for (let index = 1; index <= pdf.numPages; index++) {
      canceled();
      const progress = `Importando página ${index} de ${pdf.numPages}`;
      options.onProgress?.(progress);
      const page = await pdf.getPage(index);
      const base = page.getViewport({ scale: 1 });
      if (!Number.isFinite(base.width) || !Number.isFinite(base.height) || base.width < 1 || base.height < 1 || base.width > 14400 || base.height > 14400) throw new Error('O PDF possui uma página com dimensões incompatíveis.');
      const viewport = page.getViewport({ scale: Math.min(3, 2400 / Math.max(base.width, base.height)) });
      const canvas = document.createElement('canvas');
      try {
        canvas.width = Math.max(1, Math.ceil(viewport.width)); canvas.height = Math.max(1, Math.ceil(viewport.height));
        const context = canvas.getContext('2d'); if (!context) throw new Error('Não foi possível preparar a página do PDF.');
        await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;
        canceled();
        const image = await compactPng(canvas, { signal: options.signal, onProgress: () => options.onProgress?.(`${progress} · compactando`) }, file.size);
        total += image.length;
        if (total > 90_000_000) throw new Error('O PDF convertido é grande demais. Importe menos páginas por arquivo. Nenhuma página foi importada.');
        pages.push({ image, width: base.width, height: base.height });
      } finally { canvas.width = 0; canvas.height = 0; page.cleanup(); }
    }
    canceled();
    const name = file.name.replace(/\.pdf$/i, '').slice(0, 200);
    let project = createIndustrialProject();
    project = updateIndustrialField(project, 'numeric', '2', 'reference', name.split(/\s+[-—]\s+/)[0]);
    project = updateIndustrialField(project, 'numeric', '2', 'description', name);
    project.imported_pdf = { name: file.name, pages };
    return parseIndustrialProject(project);
  } catch (error) {
    canceled();
    if (error && typeof error === 'object' && 'name' in error && error.name === 'PasswordException') throw new Error('Este PDF está protegido por senha. Importe uma cópia sem senha.');
    if (error && typeof error === 'object' && 'name' in error && ['InvalidPDFException', 'MissingPDFException'].includes(String(error.name))) throw new Error('O arquivo PDF está inválido ou corrompido. A ficha aberta foi mantida.');
    throw error;
  } finally { options.signal?.removeEventListener('abort', abort); await task.destroy().catch(() => {}); }
}
