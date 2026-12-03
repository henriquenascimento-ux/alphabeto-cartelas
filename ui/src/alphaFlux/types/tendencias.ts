// Definições de Tipos para o Módulo ALPHABETO TENDÊNCIAS

export type TendenciaHorizonte = 'agora' | 'proxima_temporada' | 'proximo_ano' | 'longo_prazo';

export type PublicoAlvo = 'menina' | 'menino' | 'bebe' | 'unissex';

export type NivelEvidencia = 'EVIDÊNCIA FORTE' | 'EVIDÊNCIA MODERADA' | 'EVIDÊNCIA FRACA' | 'EVIDÊNCIA INSUFICIENTE';

export type StatusTendencia = 'OBSERVADO NO MERCADO' | 'EM CRESCIMENTO' | 'PREVISÃO' | 'HIPÓTESE DA IA';

export type RecomendacaoAposta =
  | 'APOSTAR'
  | 'APOSTAR COM AJUSTES'
  | 'USAR COMO COORDENADO'
  | 'REVISAR'
  | 'GUARDAR PARA OUTRA TEMPORADA'
  | 'BAIXA ADERÊNCIA NO MOMENTO';

export interface TendenciaItem {
  id: string;
  titulo: string;
  categoria: 'cores' | 'estampas' | 'modelos' | 'silhuetas' | 'materiais' | 'temas' | 'oportunidades';
  statusDirecao: 'alta' | 'emergente' | 'perdendo_forca' | 'atemporal';
  horizonte: TendenciaHorizonte;
  publico: PublicoAlvo[];
  descricao: string;
  relevanciaAlphabeto: string; // Ex: Alta compatibilidade com o DNA lúdico
  fontes: string[];
  nivelEvidencia: NivelEvidencia;
  tipoEvidencia: StatusTendencia;
  dataObservacao: string;
  tags: string[];
  isDemonstracao?: boolean;
}

export interface PaletaCorItem {
  hex: string;
  rgb?: string;
  nome: string;
  familia: string;
  forca: 'alta' | 'media' | 'baixa';
  direcao: 'crescendo' | 'estavel' | 'emergente' | 'saturada';
  temporada: string;
  aderencia: 'Alta' | 'Média' | 'Baixa';
  motivoAjuste?: string;
  pantone?: string; // "Pantone não determinado." por padrão
}

export interface PecaSugerida {
  nome: string;
  compatibilidade: number; // 0-100%
  justificativa: string;
  aplicacaoRecomendada: string; // ex: Peça inteira, barrado, conjunto com liso
}

export interface AnaliseEstampaResultado {
  id: string;
  nomeEstampa: string;
  imagemUrl: string;
  dataAnalise: string;
  tema?: string;
  temporada?: string;
  publicoDesejado?: PublicoAlvo;
  categoriaDesejada?: string;
  observacoes?: string;
  favorita?: boolean;

  // Parecer Geral
  recomendacao: RecomendacaoAposta;
  aderenciaTendencia: 'Alta' | 'Média' | 'Baixa';
  potencialComercial: 'Alto' | 'Médio' | 'Baixo';
  resumoParecer: string;

  // Scores (0-100)
  scores: {
    trendScore: number;
    commercialScore: number;
    alphabetoFit: number;
    originalityScore: number;
    productApplicationScore: number;
    colorScore: number;
  };

  // Leitura Visual
  leituraVisual: {
    estiloIlustracao: string;
    temaPrincipal: string;
    elementosChave: string[];
    escala: 'Pequena (Microprint)' | 'Média' | 'Grande / Localizada';
    densidade: 'Espaçada com respiro' | 'Equilibrada' | 'Alta densidade';
    faixaEtaria: string;
    sensacaoVisual: string;
  };

  // Cores Extraídas
  paletaCores: PaletaCorItem[];
  aderenciaCoresTexto: string;

  // Sugestões Práticas
  oQueAlteraria: string[];
  oQueManteria: string[];
  oQueEvitaria: string[];

  // Produtos & Coordenados
  pecasSugeridas: PecaSugerida[];
  ideiaCoordenado: {
    coresLisas: string[];
    segundaEstampaSugerida: string;
    acabamentosRecomendados: string[];
    sugestaoMix: string;
  };

  // Comparação com Loja Oficial Alphabeto (www.alphabeto.com)
  comparacaoAlphabeto: {
    linguagemSemelhanteNoMix: 'SIM' | 'PARCIALMENTE' | 'NÃO';
    grauNovidade: 'Alto' | 'Médio' | 'Baixo';
    possivelRepeticao: 'Baixa' | 'Média' | 'Alta';
    analiseMix: string;
    oportunidadeDestaque: string;
  };

  evidencias: {
    nivel: NivelEvidencia;
    status: StatusTendencia;
    fontesUtilizadas: string[];
  };
}

export type TendenciaAba =
  | 'radar'
  | 'pesquisa'
  | 'analise'
  | 'cores'
  | 'prints'
  | 'modelos'
  | 'marcas'
  | 'moodboards'
  | 'briefings'
  | 'coordenados'
  | 'biblioteca'
  | 'assistente';

export interface MoodboardItem {
  id: string;
  titulo: string;
  temporada: string;
  publico: PublicoAlvo;
  descricao: string;
  paletaCores: string[];
  imagens: string[];
  notas: string[];
  dataCriacao: string;
}

export interface BriefingItem {
  id: string;
  titulo: string;
  nome?: string;
  temaCentral: string;
  publico: PublicoAlvo;
  temporada: string;
  categoria: string;
  paletaCores: string[];
  elementosChave: string[];
  diretrizesModelagem: string[];
  oQueEvitar: string[];
  observacoes?: string;
  referenciasImagens?: string[];
  dataCriacao: string;
  status?: 'rascunho' | 'em_aprovacao' | 'aprovado';
}

export interface PrintBibliotecaItem {
  id: string;
  nome: string;
  imagemUrl: string;
  tema: string;
  temporada: string;
  publico: PublicoAlvo;
  estilistaResponsavel: string;
  tecnica: string;
  paletaCores: string[];
  tags: string[];
  status: 'em_desenvolvimento' | 'aprovado' | 'em_revisao';
}

export interface ModeloSugeridoItem {
  id: string;
  nome: string;
  publico: PublicoAlvo;
  categoria: string;
  descricao: string;
  detalhesConstrucao: string[];
  tecidosRecomendados?: string[];
  forcaMercado?: 'alta' | 'media' | 'baixa';
  tendenciaStatus?: 'Em alta' | 'Crescendo' | 'Consolidado Alphabeto';
  temporadaAlvo?: string;
}

export type ModeloSilhuetaItem = ModeloSugeridoItem;

export interface PrintEstampaItem {
  id: string;
  nome: string;
  imagemUrl: string;
  estilista?: string;
  estilistaResponsavel?: string;
  colecao?: string;
  tema: string;
  temporada?: string;
  publico: PublicoAlvo;
  tags: string[];
  dataCriacao?: string;
  tecnica?: string;
  paletaCores?: string[];
  analiseId?: string;
  briefingId?: string;
  status?: 'em_desenvolvimento' | 'aprovado' | 'em_revisao';
}

