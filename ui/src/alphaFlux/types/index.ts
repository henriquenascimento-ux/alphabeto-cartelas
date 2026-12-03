export type SectorId =
  // 19 Novas Colunas Globais de Desenho e Processamento (Ordem Oficial 1 a 19)
  | 'mesa_desenho'
  | 'p_desenhar_henrique'
  | 'p_desenhar_marcio'
  | 'p_desenhar_marina'
  | 'p_desenhar_rafael'
  | 'p_desenhar_leo'
  | 'p_desenhar_daniel'
  | 'desenhando_henrique'
  | 'desenhando_marcio'
  | 'desenhando_marina'
  | 'desenhando_daniel'
  | 'desenhando_rafael'
  | 'desenhando_leo'
  | 'aprovacao_desenho'
  | 'desenho_aprovado'
  | 'prod_sublimacao'
  | 'distribuicao_bb'
  | 'programa_bordado'
  | 'peca_sem_desenho'
  // Setores Tradicionais de Produção (Ordem 20 a 33)
  | 'pre_corte'
  | 'corte'
  | 'silk'
  | 'sublimacao_impressora'
  | 'sublimacao_calandra'
  | 'bordado'
  | 'almoxarifado'
  | 'mostruario'
  | 'lavanderia'
  | 'costura_malha'
  | 'costura_tecido'
  | 'embalagem'
  | 'loja_virtual'
  | 'compras'
  | (string & {});

export interface SectorConfig {
  id: SectorId;
  name: string;
  order: number;
  color: string;
  badgeBg: string;
  description: string;
  group?: string;
}

export interface CoordenadoConfig {
  id: string;
  nome: string;
  cor: string;
  descricao?: string;
  ativo?: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  role: string;
  sectorGroup: string;
  avatar?: string;
  username?: string;
  email?: string;
  password?: string;
  accessLevel?: 'admin' | 'user' | 'viewer';
  status?: 'active' | 'inactive';
  avatarUrl?: string;
  avatarConfig?: {
    bgColor: string;
    textColor: string;
    icon: string;
    hairColor?: string;
  };
}

export interface Contratempo {
  id: string;
  motivo: string;
  usuario: string;
  data: string;
  resolvido: boolean;
  observacoes?: string;
}

export interface InsumoRow {
  descricao: string;
  insumos: string[]; // INSUMO 1 to INSUMO 6
}

export interface GradeQtyRow {
  descricao: string; // Tamanho (ex: 3-6m, 6-9m, etc.)
  cor1: number;
  cor2: number;
  cor3: number;
}

export interface ReferenceItem {
  id: string;
  ref: string; // ex: 8L-66148 or 8H-66144A or 66057
  item: string; // ex: 1A or 8H or 8L
  mapa: string; // ex: MAIO VERÃO 27 or SETEMBRO or JANEIRO
  coordenado: string; // ex: COORD.FLORES NO JARDIM, MENINO LEGAL, avulso bb
  coordenadoColor: string; // hex code for distinct color
  isNew?: boolean;
  favorito?: boolean;
  images?: string[];
  imagensReferencia?: string[];
  descTecnica?: string;
  flatLayFront?: string; // Foto flat lay frente com fundo branco
  flatLayBack?: string;  // Foto flat lay costas com fundo branco
  flatLayDetail?: string; // Foto de detalhe em fundo branco
  
  // Ficha Cadastral / Técnica
  colecao: string; // ex: SETEMBRO VER 27/28
  equipe: string; // ex: adm
  descComercial: string; // ex: PIMPÃO EM 1/2 MALHA C/ SILK
  grade: number; // ex: 650
  precoSugerido: number; // ex: 129.95
  secao: string; // ex: Bebê MO, Menino, Menina
  estilista: string; // ex: Carolina, Ana, Samara
  categoria: string; // ex: Pimpão, Conjunto, Camiseta, Vestido
  tema: string; // ex: Espacial, Flores no Jardim
  coresFundo1: string; // ex: Branco
  coresFundo2: string; // ex: Verde
  tamanho: string; // ex: 3-6 / 6-9 / 9-12 / 12-18 meses
  tecido: string; // ex: 1/2 malha e ribana
  descModelo: string; // ex: Pimpão m/c estampa Planetinha
  descAviamento: string[]; // ex: ['Ribana na gola', 'Silk e aplicação', 'Etiqueta orelhinha']
  desenhoSilkeAplicacao: string; // texto rico do desenho/silk
  
  // Pipeline & Workflow state
  currentSector: SectorId;
  currentEtapa: string; // ex: "Aprovação de Bandeira / Sublimação", "Desenhistas / ALTERAÇÃO HENRIQUE"
  currentStatus: 'MOVIMENTACAO' | 'PARADO' | 'EM PROCESSO' | 'AGUARDANDO' | 'APROVADO';
  tempoParado: string;
  apuracao: string;
  dataEntradaEtapa: string;
  
  imageUrl: string;
  
  // Tabelas de Cores e Insumos
  cor1Itens: InsumoRow[];
  cor2Itens: InsumoRow[];
  cor3Itens: InsumoRow[];
  qtdeItens: GradeQtyRow[];
  
  // Contratempos e Alertas
  alerta?: string;
  contratempos: Contratempo[];
  
  // Campos Financeiros & Adicionais
  custo?: number;
  preCusto?: number;
  precoFinal?: number;
  tamanhoInicial?: string;
  desenhista?: string;
  pilotista?: string;
  modelista?: string;
  secao2?: string;
  estilista2?: string;
  referenciaSecundaria?: string;
  statusDesenho?: string;
  linkFicha?: string;

  // Ficha Completa da Referência (Padrão Oficial Alphabeto)
  tipoFicha?: string; // ex: '1-Ficha Estilo'
  materiaisDetalhados?: MaterialRow[];
  imagensReferenciaComLegenda?: ImagemReferenciaItem[];
  dataCriacao?: string;
  dataAtualizacao?: string;
}

export interface MaterialRow {
  tecido: string;
  composicao: string;
  cores: string;
  quantidade: string;
  aplicacao: string;
}

export interface ImagemReferenciaItem {
  id: string;
  url: string;
  legenda: string;
  tipo?: string; // 'silk' | 'bordado' | 'estampa' | 'amostra' | 'aviamento' | 'inspiracao' | 'modelagem'
}

export interface CommentRecord {
  id: string;
  referenceId: string;
  refCode: string;
  usuario: string;
  data: string;
  titulo?: string;
  anotacao: string;
  arquivos?: Array<{
    name: string;
    url?: string;
    size?: string;
  }>;
  notificado?: string;
  fichaReferenciada?: string;
}

export interface MovementRecord {
  id: string;
  referenceId: string;
  dtEntrada: string;
  dtSaida: string;
  tempoParado: string;
  apuracao: string;
  status: string;
  usuario: string;
  etapa: string;
  subetapa?: string;
  mensagem: string;
  partes: string;
  fase: string;
  estorno: boolean;
}

export type NotificationType = 'comentario' | 'mencao' | 'atraso' | 'movimentacao' | 'tarefa' | 'alerta';

export interface NotificationItem {
  id: string;
  autorNome: string;
  autorRole?: string;
  autorAvatar?: string;
  acaoTexto: string;
  mensagem: string;
  dataHora: string;
  timestamp: number;
  lida: boolean;
  tipo: NotificationType;
  
  // Referência relacionada
  referenceId?: string;
  refCode?: string;
  coordenado?: string;
  mapa?: string;
  setorAtual?: string;
  setorId?: SectorId;
}

export interface ChatReferenceAttachment {
  referenceId: string;
  ref: string;
  coordenado: string;
  coordenadoColor?: string;
  setorName: string;
  setorId?: SectorId;
  mapa?: string;
  imageUrl?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: number;
  timeFormatted: string;
  read: boolean;
  referenceAttachment?: ChatReferenceAttachment;
}

export interface UserColumnPreferences {
  userId: string;
  hiddenColumnIds: string[];
  columnOrder?: string[];
}

