import type { ImageProgress, IndustrialPixels } from './industrialImageFile';

export function readProfessionalImage(file: File, progress?: ImageProgress, signal?: AbortSignal): Promise<IndustrialPixels> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Conversão cancelada.', 'AbortError')); return; }
    let worker: Worker;
    try { worker = new Worker(new URL('./industrialImage.worker.ts', import.meta.url), { type: 'module' }); }
    catch { reject(new Error('Este navegador não conseguiu iniciar a conversão. Tente em um navegador atualizado.')); return; }
    const cleanup = () => { worker.terminate(); signal?.removeEventListener('abort', cancel); };
    const cancel = () => { cleanup(); reject(new DOMException('Conversão cancelada.', 'AbortError')); };
    signal?.addEventListener('abort', cancel, { once: true });
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') { progress?.(data.message); return; }
      cleanup();
      if (data.type === 'done') resolve(data.pixels);
      else reject(new Error(data.message || 'Não foi possível converter este arquivo.'));
    };
    worker.onerror = event => {
      event.preventDefault(); cleanup();
      reject(new Error('O dispositivo não conseguiu concluir a conversão. Tente novamente em um computador com mais memória.'));
    };
    worker.postMessage({ file });
  });
}
