import { CustomDecorItem } from '../types';

export interface DecorCatalogEntry {
  name: string;
  filename: string;
  label: string;
  defaultWidth: number;
  category: 'ilustracao' | 'objeto' | 'grafismo';
}

export const OFFICIAL_CATALOG: DecorCatalogEntry[] = [
  { name: 'CURVAS', filename: 'CURVAS.png', label: 'Curvas Onduladas Roxas', defaultWidth: 140, category: 'grafismo' },
  { name: 'NUVEM', filename: 'NUVEM.png', label: 'Nuvem Roxa Sorridente', defaultWidth: 155, category: 'ilustracao' },
  { name: 'ARCO IRIS', filename: 'ARCO IRIS.png', label: 'Arco-Íris 5 Cores', defaultWidth: 210, category: 'ilustracao' },
  { name: 'RAIO', filename: 'RAIO.png', label: 'Raio Rosa e Amarelo', defaultWidth: 115, category: 'grafismo' },
  { name: 'FLOR', filename: 'FLOR.png', label: 'Tulipa Rosa Sorridente', defaultWidth: 130, category: 'ilustracao' },
  { name: 'FLOR 2', filename: 'FLOR 2.png', label: 'Flor Nuvem Azul', defaultWidth: 125, category: 'ilustracao' },
  { name: 'CEREJA', filename: 'CEREJA.png', label: 'Cerejinhas Azuis Sorridentes', defaultWidth: 135, category: 'ilustracao' },
  { name: 'CORAÇÃO', filename: 'CORAÇÃO.png', label: 'Coração de Patins', defaultWidth: 140, category: 'ilustracao' },
  { name: 'ESTRELA VERMELHA', filename: 'ESTRELA VERMELHA.png', label: 'Estrela Vermelha Sorridente', defaultWidth: 120, category: 'ilustracao' },
  { name: 'CASA', filename: 'CASA.png', label: 'Casinha Xadrez Artística', defaultWidth: 145, category: 'objeto' },
  { name: 'MATINHO', filename: 'MATINHO.png', label: 'Folhagem Azul', defaultWidth: 120, category: 'ilustracao' },
  { name: 'VESTO', filename: 'VESTO.png', label: 'Pássaro Amarelo (Vesto)', defaultWidth: 130, category: 'ilustracao' },
  { name: 'ZIG', filename: 'ZIG.png', label: 'Zigue-Zague Amarelo e Roxo (Diagonal)', defaultWidth: 140, category: 'grafismo' },
  { name: 'ZIG 2', filename: 'ZIG 2.png', label: 'Zigue-Zague Amarelo e Roxo (Horizontal)', defaultWidth: 140, category: 'grafismo' },
  { name: 'CANTO', filename: 'CANTO.png', label: 'Curvas Duplas Inferior', defaultWidth: 150, category: 'grafismo' },
  { name: 'CANTO 2', filename: 'CANTO 2.png', label: 'Curvas Duplas Superior', defaultWidth: 150, category: 'grafismo' },
];

export const DEFAULT_DECOR_ITEMS: CustomDecorItem[] = [
  {
    id: 'decor-curvas-left',
    name: 'CURVAS',
    filename: 'CURVAS.png',
    alt: 'Curvas onduladas Alphabeto',
    xPercent: 7,
    yPercent: 5,
    widthPx: 140,
    rotationDeg: -2,
    opacity: 1,
    visible: true,
  },
  {
    id: 'decor-nuvem-left',
    name: 'NUVEM',
    filename: 'NUVEM.png',
    alt: 'Nuvem roxa sorridente Alphabeto',
    xPercent: 7.5,
    yPercent: 24,
    widthPx: 155,
    rotationDeg: 2,
    opacity: 1,
    visible: true,
  },
  {
    id: 'decor-arcoiris-right',
    name: 'ARCO IRIS',
    filename: 'ARCO IRIS.png',
    alt: 'Arco-íris aquarelado Alphabeto',
    xPercent: 79,
    yPercent: 14,
    widthPx: 210,
    rotationDeg: 0,
    opacity: 1,
    visible: true,
  },
  {
    id: 'decor-raio-right',
    name: 'RAIO',
    filename: 'RAIO.png',
    alt: 'Raio estilizado Alphabeto',
    xPercent: 82,
    yPercent: 48,
    widthPx: 115,
    rotationDeg: 4,
    opacity: 1,
    visible: true,
  },
];
