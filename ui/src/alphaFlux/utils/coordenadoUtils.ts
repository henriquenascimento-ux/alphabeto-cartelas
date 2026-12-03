import { CoordenadoConfig } from '../types';

/**
 * PALETA PRINCIPAL DE APOIO ALPHAFLUX (Alphabeto Moda Infantil)
 * Cores complementares para organização visual, abas, badges, indicadores e coordenados:
 * - Amarelo: #FDEC00
 * - Azul: #42AAFF
 * - Rosa: #FDA3ED
 * - Coral: #FF5756
 * - Verde: #A9F495
 * O laranja da logo continua sendo a cor principal da marca e ações fundamentais.
 */
export const ALPHA_SUPPORT_PALETTE = [
  {
    id: 'yellow',
    name: 'Amarelo',
    hex: '#FDEC00',
    contrastText: '#0F172A',
    badgeText: '#716400',
    badgeBg: 'rgba(253, 236, 0, 0.22)',
    badgeBorder: 'rgba(230, 213, 0, 0.70)',
  },
  {
    id: 'blue',
    name: 'Azul',
    hex: '#42AAFF',
    contrastText: '#FFFFFF',
    badgeText: '#026094',
    badgeBg: 'rgba(66, 170, 255, 0.16)',
    badgeBorder: 'rgba(66, 170, 255, 0.55)',
  },
  {
    id: 'pink',
    name: 'Rosa',
    hex: '#FDA3ED',
    contrastText: '#0F172A',
    badgeText: '#961247',
    badgeBg: 'rgba(253, 163, 237, 0.24)',
    badgeBorder: 'rgba(244, 114, 208, 0.70)',
  },
  {
    id: 'coral',
    name: 'Coral',
    hex: '#FF5756',
    contrastText: '#FFFFFF',
    badgeText: '#991B1B',
    badgeBg: 'rgba(255, 87, 86, 0.16)',
    badgeBorder: 'rgba(232, 62, 61, 0.55)',
  },
  {
    id: 'green',
    name: 'Verde',
    hex: '#A9F495',
    contrastText: '#0F172A',
    badgeText: '#145E2E',
    badgeBg: 'rgba(169, 244, 149, 0.30)',
    badgeBorder: 'rgba(131, 222, 106, 0.75)',
  },
] as const;

/**
 * Normaliza o nome do coordenado para comparação consistente
 * Ex: "COORDENADO - MENINO LEGAL" -> "MENINO LEGAL"
 * "COORD.FLORES NO JARDIM" -> "FLORES NO JARDIM"
 */
export function normalizeCoordenadoKey(name: string): string {
  if (!name) return '';
  return name
    .trim()
    .toUpperCase()
    .replace(/^COORDENADO\s*[-–—:]\s*/i, '')
    .replace(/^COORD\.\s*[-–—:]?\s*/i, '')
    .replace(/^COORD\s*[-–—:]?\s*/i, '')
    .trim();
}

/**
 * Calcula o contraste do ícone ou texto sobre o fundo da aba
 * Amarelo (#FDEC00), Rosa (#FDA3ED) e Verde (#A9F495) recebem grafite (#0F172A)
 * Azul (#42AAFF) e Coral (#FF5756) recebem branco (#FFFFFF)
 */
export function getContrastTextColor(hex: string): '#FFFFFF' | '#0F172A' {
  if (!hex) return '#0F172A';
  const clean = hex.toUpperCase().trim();
  if (clean === '#FDEC00' || clean === '#A9F495' || clean === '#FDA3ED') {
    return '#0F172A';
  }
  if (clean === '#42AAFF' || clean === '#FF5756') {
    return '#FFFFFF';
  }

  let cleanHex = hex.replace('#', '').trim();
  if (cleanHex.length === 3) {
    cleanHex = cleanHex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (cleanHex.length !== 6) return '#FFFFFF';

  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);

  if (isNaN(r) || isNaN(g) || isNaN(b)) return '#FFFFFF';
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 155 ? '#0F172A' : '#FFFFFF';
}

/**
 * Estilo refinado para badges, tags e filtros complementares
 */
export function getCoordenadoBadgeStyle(hex?: string): {
  bg: string;
  border: string;
  text: string;
} {
  const clean = (hex || '').toUpperCase().trim();
  switch (clean) {
    case '#FDEC00':
      return {
        bg: 'rgba(253, 236, 0, 0.22)',
        border: 'rgba(230, 213, 0, 0.70)',
        text: '#716400',
      };
    case '#42AAFF':
      return {
        bg: 'rgba(66, 170, 255, 0.16)',
        border: 'rgba(66, 170, 255, 0.55)',
        text: '#026094',
      };
    case '#FDA3ED':
      return {
        bg: 'rgba(253, 163, 237, 0.24)',
        border: 'rgba(244, 114, 208, 0.70)',
        text: '#961247',
      };
    case '#FF5756':
      return {
        bg: 'rgba(255, 87, 86, 0.16)',
        border: 'rgba(232, 62, 61, 0.55)',
        text: '#991B1B',
      };
    case '#A9F495':
      return {
        bg: 'rgba(169, 244, 149, 0.30)',
        border: 'rgba(131, 222, 106, 0.75)',
        text: '#145E2E',
      };
    default:
      return {
        bg: 'rgba(148, 163, 184, 0.15)',
        border: 'rgba(148, 163, 184, 0.40)',
        text: '#475569',
      };
  }
}

/**
 * Paleta de Cores Oficiais da Paleta de Apoio do ALPHAFLUX
 * Exclusivamente os 5 tons padronizados
 */
export const COORDENADO_PRESET_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'Amarelo (#FDEC00)', hex: '#FDEC00' },
  { name: 'Azul (#42AAFF)', hex: '#42AAFF' },
  { name: 'Rosa (#FDA3ED)', hex: '#FDA3ED' },
  { name: 'Coral (#FF5756)', hex: '#FF5756' },
  { name: 'Verde (#A9F495)', hex: '#A9F495' },
];

/**
 * Coordenados Oficiais Iniciais mapeados na Paleta de Apoio
 * - Menino Legal -> Azul (#42AAFF)
 * - Flores no Jardim -> Rosa (#FDA3ED)
 * - Avulso BB -> Verde (#A9F495)
 * - Dinossauros Diver -> Amarelo (#FDEC00)
 * - Feras do Asfalto -> Coral (#FF5756)
 * - Safari Baby -> Amarelo (#FDEC00)
 */
export const DEFAULT_COORDENADOS: CoordenadoConfig[] = [
  {
    id: 'coord-menino-legal',
    nome: 'MENINO LEGAL',
    cor: '#42AAFF', // Azul
    descricao: 'Coordenado masculino moderno com temática urbana',
    ativo: true,
  },
  {
    id: 'coord-flores-no-jardim',
    nome: 'FLORES NO JARDIM',
    cor: '#FDA3ED', // Rosa
    descricao: 'Coordenado feminino delicado com estampas florais e babados',
    ativo: true,
  },
  {
    id: 'coord-avulso-bb',
    nome: 'AVULSO BB',
    cor: '#A9F495', // Verde
    descricao: 'Peças avulsas para bebês recém-nascidos e primeiros passos',
    ativo: true,
  },
  {
    id: 'coord-dinossauros-diver',
    nome: 'DINOSSAUROS DIVER',
    cor: '#FDEC00', // Amarelo
    descricao: 'Linha lúdica de dinossauros para linha infantil',
    ativo: true,
  },
  {
    id: 'coord-feras-asfalto',
    nome: 'FERAS DO ASFALTO',
    cor: '#FF5756', // Coral
    descricao: 'Linha radical e automobilismo juvenil',
    ativo: true,
  },
  {
    id: 'coord-safari-baby',
    nome: 'SAFARI BABY',
    cor: '#FDEC00', // Amarelo
    descricao: 'Animais da floresta em tons suaves',
    ativo: true,
  },
];

/**
 * Retorna uma cor consistente para um coordenado com base em:
 * 1. Cadastro existente de coordenados
 * 2. Padrão inicial do sistema
 * 3. Hashing determinístico estritamente nos 5 tons da paleta de apoio
 * Cards pertencentes ao mesmo Coordenado mantêm SEMPRE a mesma cor.
 */
export function resolveCoordenadoColor(
  coordenadoName?: string,
  explicitColor?: string,
  registry?: CoordenadoConfig[]
): string {
  if (!coordenadoName || coordenadoName.trim() === '') {
    return explicitColor || '#42AAFF';
  }

  const cleanKey = normalizeCoordenadoKey(coordenadoName);

  // 1. Procura na lista de coordenados cadastrados (se a cor for uma das 5 cores oficiais ou válida)
  if (registry && registry.length > 0) {
    const found = registry.find((c) => {
      const cKey = normalizeCoordenadoKey(c.nome);
      return (
        cKey === cleanKey ||
        c.nome.toUpperCase() === coordenadoName.trim().toUpperCase()
      );
    });
    if (found && found.cor) {
      return found.cor;
    }
  }

  // 2. Procura nos padrões padrão do sistema
  const defaultFound = DEFAULT_COORDENADOS.find((c) => {
    const cKey = normalizeCoordenadoKey(c.nome);
    return (
      cKey === cleanKey ||
      c.nome.toUpperCase() === coordenadoName.trim().toUpperCase()
    );
  });
  if (defaultFound && defaultFound.cor) {
    return defaultFound.cor;
  }

  // 3. Se o item já tem uma cor explícita que pertença aos 5 tons oficiais
  const ALLOWED_COLORS = ['#FDEC00', '#42AAFF', '#FDA3ED', '#FF5756', '#A9F495'];
  if (explicitColor && ALLOWED_COLORS.includes(explicitColor.toUpperCase())) {
    return explicitColor.toUpperCase();
  }

  // 4. Mapeamento determinístico estrito nos 5 tons oficiais
  let hash = 0;
  for (let i = 0; i < cleanKey.length; i++) {
    hash = cleanKey.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % COORDENADO_PRESET_COLORS.length;
  return COORDENADO_PRESET_COLORS[index].hex;
}
