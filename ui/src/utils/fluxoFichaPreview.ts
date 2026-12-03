import type { FluxoFicha } from './fluxoFicha';
import { FICHA_PAPER_WIDTH, fichaCarouselFit } from './fichaCarouselLayout';

export const FLUXO_PREVIEW_WIDTH = FICHA_PAPER_WIDTH;
export const FLUXO_PREVIEW_HEIGHT = 1123;

export function fluxoPreviewFit(width: number, height: number, sheetHeight: number, count = 1) {
  return fichaCarouselFit(width, height, sheetHeight, count);
}

export interface FluxoFichaPage {
  key: string;
  tab: 'ficha' | 'fotos' | 'complementos';
  photoPage: number;
  label: string;
}

export function fluxoFichaPageNavigation(project: Pick<FluxoFicha, 'photos'>, currentKey: string) {
  const photoCount = Math.max(1, Math.ceil(project.photos.length / 4));
  const pages: FluxoFichaPage[] = [
    { key: 'ficha', tab: 'ficha', photoPage: 0, label: 'Ficha da peça' },
    ...Array.from({ length: photoCount }, (_, photoPage): FluxoFichaPage => ({
      key: `fotos-${photoPage}`, tab: 'fotos', photoPage,
      label: photoCount > 1 ? `Fotos ${photoPage + 1} de ${photoCount}` : 'Fotos',
    })),
    { key: 'complementos', tab: 'complementos', photoPage: 0, label: 'Materiais e medidas' },
  ];
  let index = pages.findIndex(page => page.key === currentKey);
  if (index < 0) index = /^fotos-\d+$/.test(currentKey) ? photoCount : 0;
  return {
    pages, current: pages[index], index, count: pages.length,
    previous: pages[(index - 1 + pages.length) % pages.length],
    next: pages[(index + 1) % pages.length],
  };
}
