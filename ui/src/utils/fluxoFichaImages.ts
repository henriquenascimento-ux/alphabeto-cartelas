import { readIndustrialFichaImage } from './industrialFichaImage';
import { loadIndustrialImage } from './industrialFichaRender';
import { isFluxoImageSource } from './fluxoFicha';

const MAX_BYTES = 10 * 1024 * 1024;
function byteSize(src: string): number {
  const data = src.slice(src.indexOf(',') + 1);
  return Math.floor(data.length * 3 / 4) - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
}
export async function readFluxoFichaImage(file: File): Promise<string> {
  let src = await readIndustrialFichaImage(file, { trimMargins: false });
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src)) throw new Error('Não foi possível preparar uma imagem válida para a ficha.');
  if (byteSize(src) > MAX_BYTES) {
    const image = await loadIndustrialImage(src);
    let scale = Math.min(.85, Math.sqrt(MAX_BYTES / byteSize(src)) * .9);
    for (let attempt = 0; attempt < 5 && byteSize(src) > MAX_BYTES; attempt++) {
      const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.floor(image.width * scale)); canvas.height = Math.max(1, Math.floor(image.height * scale));
      const context = canvas.getContext('2d'); if (!context) throw new Error('Não foi possível otimizar a imagem.');
      context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
      src = canvas.toDataURL('image/png'); scale *= .8;
    }
  }
  if (byteSize(src) > MAX_BYTES || !isFluxoImageSource(src)) throw new Error('A imagem ficou grande demais. Importe uma versão menor; a imagem anterior foi preservada.');
  return src;
}
