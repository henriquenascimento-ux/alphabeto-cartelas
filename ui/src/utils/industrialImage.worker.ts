import { readIndustrialPhotoshop } from './industrialPhotoshopImage';
import { readIndustrialTiff } from './industrialTiffImage';

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ file: File }>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};
scope.onmessage = async ({ data: { file } }) => {
  try {
    const progress = (message: string) => scope.postMessage({ type: 'progress', message });
    const pixels = /\.tiff?$/i.test(file.name) || /image\/tiff/i.test(file.type)
      ? await readIndustrialTiff(file, progress) : await readIndustrialPhotoshop(file, progress);
    scope.postMessage({ type: 'done', pixels }, [pixels.data.buffer as ArrayBuffer]);
  } catch (reason) {
    scope.postMessage({ type: 'error', message: reason instanceof Error ? reason.message : 'Não foi possível converter este arquivo.' });
  }
};
