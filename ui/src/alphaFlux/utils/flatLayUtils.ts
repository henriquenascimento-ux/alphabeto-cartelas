import { ReferenceItem } from '../types';

/**
 * URLs de fotos flat lay profissionais e limpas em fundo branco
 * exclusivas para exibição nos cards do Kanban.
 */
export const FLAT_LAY_CATALOG: Record<string, {
  flatLayFront: string;
  flatLayBack?: string;
  flatLayDetail?: string;
}> = {
  // Conjunto Bebê / Floral / Amarelo e Verde
  conjunto_floral: {
    flatLayFront: 'https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=400&bg=fff',
    flatLayBack: 'https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=400&bg=fff',
  },
  // Pimpão / Macacãozinho Bebê
  pimpao_bebe: {
    flatLayFront: 'https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=400&bg=fff',
  },
  // Camiseta Polo Infantil / Menino
  polo_menino: {
    flatLayFront: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=400&bg=fff',
  },
  // Vestido Infantil / Floral / Rosa
  vestido_menina: {
    flatLayFront: 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=400&bg=fff',
  },
  // Bermuda / Shorts Infantil
  bermuda_infantil: {
    flatLayFront: 'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?auto=format&fit=crop&w=400&bg=fff',
  },
  // Camiseta básica infantil
  camiseta_basica: {
    flatLayFront: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=400&bg=fff',
  },
};

/**
 * Função utilitária para detectar se uma imagem parece conter pessoas/crianças ou cenário poluído,
 * ou se é uma foto reconhecida de modelo.
 */
export function isModelOrChildPhoto(url?: string | null): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  // Palavras-chave ou URLs de fotos com crianças/modelos
  return (
    lower.includes('model') ||
    lower.includes('child') ||
    lower.includes('kid') ||
    lower.includes('baby-face') ||
    lower.includes('photo-1519457431-44ccd64a579b') || // foto com criança/modelo
    lower.includes('photo-1503944583220-79d8926ad5e2') || // foto com criança sorrindo/modelo
    lower.includes('photo-1518831959646-742c3a14ebf7') || // menina posando/modelo
    lower.includes('photo-1471286174890-9c112ffca56a')    // criança pulando/modelo
  );
}

/**
 * Determina se a URL ou nome indica flat lay em fundo branco
 */
export function isFlatLay(url?: string | null): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (isModelOrChildPhoto(url)) return false;
  return (
    lower.includes('flat') ||
    lower.includes('product') ||
    lower.includes('piece') ||
    lower.includes('frente') ||
    lower.includes('costas') ||
    lower.includes('white') ||
    lower.includes('bg=fff') ||
    lower.includes('ecommerce')
  );
}

/**
 * Prioriza estritamente a foto da peça em Flat Lay com fundo branco
 * seguindo a hierarquia da Alphabeto:
 * 1. flat lay frente (fundo branco)
 * 2. flat lay costas (fundo branco)
 * 3. detalhe da peça
 * 4. outras imagens de produto (sem criança/modelo)
 * Se não existir flat lay cadastrada, retorna null (para exibir placeholder limpo ou vazio com "sem imagem").
 */
export function getCardFlatLayImage(item: ReferenceItem): string | null {
  // 1. Campo explícito flatLayFront
  if (item.flatLayFront) {
    return item.flatLayFront;
  }

  // 2. Busca dentro da lista de imagens se houver
  if (item.images && item.images.length > 0) {
    // Prioridade 1: foto marcada ou identificada como flat lay frente
    const flatFront = item.images.find(
      (img) => (img.toLowerCase().includes('frente') || img.toLowerCase().includes('front')) && !isModelOrChildPhoto(img)
    );
    if (flatFront) return flatFront;

    // Prioridade 2: flat lay costas
    const flatBack = item.images.find(
      (img) => (img.toLowerCase().includes('costas') || img.toLowerCase().includes('back')) && !isModelOrChildPhoto(img)
    );
    if (flatBack) return flatBack;

    // Prioridade 3: detalhe
    const flatDetail = item.images.find(
      (img) => img.toLowerCase().includes('detalhe') && !isModelOrChildPhoto(img)
    );
    if (flatDetail) return flatDetail;

    // Prioridade 4: qualquer imagem da lista que NÃO seja modelo/criança
    const cleanImg = item.images.find((img) => !isModelOrChildPhoto(img));
    if (cleanImg) return cleanImg;
  }

  // 3. Campo explícito flatLayBack ou flatLayDetail
  if (item.flatLayBack) {
    return item.flatLayBack;
  }
  if (item.flatLayDetail && !isModelOrChildPhoto(item.flatLayDetail)) {
    return item.flatLayDetail;
  }

  // 4. Se a imageUrl principal for declaradamente flat lay ou não for de modelo/criança
  if (item.imageUrl && !isModelOrChildPhoto(item.imageUrl)) {
    return item.imageUrl;
  }

  // Se não existir flat lay cadastrada e a imagem atual for com criança/modelo:
  // NÃO usar foto de criança/modelo. Retornar null para exibir o placeholder limpo técnico.
  return null;
}
