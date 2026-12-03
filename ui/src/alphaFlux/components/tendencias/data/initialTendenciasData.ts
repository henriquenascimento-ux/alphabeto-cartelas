import {
  TendenciaItem,
  PaletaCorItem,
  ModeloSilhuetaItem,
  PrintEstampaItem,
  MoodboardItem,
  BriefingItem,
  AnaliseEstampaResultado,
} from '../../../types/tendencias';

// DADOS INICIAIS DO RADAR DE TENDÊNCIAS (Identificados como DEMONSTRAÇÃO)
export const INITIAL_TENDENCIAS: TendenciaItem[] = [
  {
    id: 'tend-1',
    titulo: 'Florais Naïf e Botânica Aquática',
    categoria: 'estampas',
    statusDirecao: 'emergente',
    horizonte: 'proxima_temporada',
    publico: ['menina', 'bebe'],
    descricao: 'Motivos florais desenhados com traço infantil livre (estilo giz de cera ou guache), combinados a elementos aquáticos e botânicos frescos.',
    relevanciaAlphabeto: 'Altíssima afinidade com o DNA lúdico e afetuoso da Alphabeto. Excelente para vestidos de verão e conjuntos leves.',
    fontes: ['WGSN Kids S/S 26', 'Fábula Benchmark', 'Alphabeto Loja Oficial (Observação de mix)'],
    nivelEvidencia: 'EVIDÊNCIA MODERADA',
    tipoEvidencia: 'EM CRESCIMENTO',
    dataObservacao: '10/09/2026',
    tags: ['floral', 'naïf', 'botânica', 'verão'],
    isDemonstracao: true,
  },
  {
    id: 'tend-2',
    titulo: 'Frutas Tropicais em Escala Média e Respiro Amplo',
    categoria: 'estampas',
    statusDirecao: 'alta',
    horizonte: 'agora',
    publico: ['menina', 'menino', 'bebe'],
    descricao: 'Estampas de frutas (tomate, cereja, limão siciliano, melancia) com espaçamento generoso entre elementos, evitando saturação visual.',
    relevanciaAlphabeto: 'A Alphabeto já possui tradição forte em frutinhas; a oportunidade é renovar pela escala maior e composição mais limpa.',
    fontes: ['Alphabeto Loja Oficial', 'Zara Kids Summer', 'Pinterest Trends'],
    nivelEvidencia: 'EVIDÊNCIA FORTE',
    tipoEvidencia: 'OBSERVADO NO MERCADO',
    dataObservacao: '05/09/2026',
    tags: ['frutas', 'tomatinho', 'limão', 'fresco'],
    isDemonstracao: true,
  },
  {
    id: 'tend-3',
    titulo: 'Terracota Solar, Manteiga e Verde Sálvia',
    categoria: 'cores',
    statusDirecao: 'alta',
    horizonte: 'proxima_temporada',
    publico: ['menina', 'menino', 'unissex'],
    descricao: 'Transição dos tons neon estridentes para uma cartela solar suave e acolhedora: amarelo manteiga, verde sálvia e nuances terrosas leves.',
    relevanciaAlphabeto: 'Conecta-se perfeitamente com os tons aconchegantes que os pais buscam na infância natural da marca.',
    fontes: ['WGSN Colour Forecast', 'Loja Oficial Alphabeto', 'Google Trends Moda Infantil'],
    nivelEvidencia: 'EVIDÊNCIA FORTE',
    tipoEvidencia: 'EM CRESCIMENTO',
    dataObservacao: '12/09/2026',
    tags: ['amarelo manteiga', 'verde sálvia', 'terracota'],
    isDemonstracao: true,
  },
  {
    id: 'tend-4',
    titulo: 'Silhueta Boxy e Conjuntos Estruturados Soltos',
    categoria: 'modelos',
    statusDirecao: 'alta',
    horizonte: 'agora',
    publico: ['menino', 'unissex', 'menina'],
    descricao: 'Camisetas com ombro ligeiramente caído e caimento quadrado (boxy fit), combinadas com bermudas soltinhas de elástico em tecido leve.',
    relevanciaAlphabeto: 'Excelente resposta comercial para a linha menino e unissex, modernizando a modelagem sem perder o conforto para brincar.',
    fontes: ['Next Kids', 'Zara Kids', 'H&M Kids'],
    nivelEvidencia: 'EVIDÊNCIA FORTE',
    tipoEvidencia: 'OBSERVADO NO MERCADO',
    dataObservacao: '01/09/2026',
    tags: ['boxy', 'conforto', 'conjuntos'],
    isDemonstracao: true,
  },
  {
    id: 'tend-5',
    titulo: 'Listras Náuticas Irregulares e Traço Artesanal',
    categoria: 'estampas',
    statusDirecao: 'emergente',
    horizonte: 'proximo_ano',
    publico: ['menino', 'menina', 'bebe'],
    descricao: 'Clássico náutico reinterpretado com linhas orgânicas, onduladas ou pintadas à mão, afastando-se da rigidez geométrica.',
    relevanciaAlphabeto: 'O náutico é um pilar comercial da Alphabeto todo verão; essa releitura manual traz valor agregado artesanal.',
    fontes: ['WGSN Kids Preview', 'Pinterest Kids Fashion'],
    nivelEvidencia: 'EVIDÊNCIA MODERADA',
    tipoEvidencia: 'PREVISÃO',
    dataObservacao: '14/09/2026',
    tags: ['náutico', 'artesanal', 'listras'],
    isDemonstracao: true,
  },
  {
    id: 'tend-6',
    titulo: 'Neon Estridente e Saturação Plástica',
    categoria: 'cores',
    statusDirecao: 'perdendo_forca',
    horizonte: 'agora',
    publico: ['menina', 'menino'],
    descricao: 'Tons fluorescentes saturados e artificiais começam a recuar no vestuário infantil, cedendo espaço a tons luminosos porém orgânicos.',
    relevanciaAlphabeto: 'Alinhado com a identidade Alphabeto, que sempre priorizou a essência doce e solar da infância.',
    fontes: ['WGSN Market Analysis', 'Varejo Infantil Brasil'],
    nivelEvidencia: 'EVIDÊNCIA FORTE',
    tipoEvidencia: 'OBSERVADO NO MERCADO',
    dataObservacao: '08/09/2026',
    tags: ['neon', 'saturação', 'declínio'],
    isDemonstracao: true,
  },
  {
    id: 'tend-7',
    titulo: 'Tecidos Texturizados (Gaze de Algodão, Waffle e Linho Touch)',
    categoria: 'materiais',
    statusDirecao: 'alta',
    horizonte: 'proxima_temporada',
    publico: ['bebe', 'menina', 'menino'],
    descricao: 'Materiais com relevo táctil natural que não precisam ser passados a ferro e conferem riqueza visual mesmo em peças lisas.',
    relevanciaAlphabeto: 'Perfeito para enriquecer coordenados lisos que acompanham as peças estampadas mais elaboradas.',
    fontes: ['Renner Kids', 'Loja Oficial Alphabeto', 'WGSN Materials'],
    nivelEvidencia: 'EVIDÊNCIA FORTE',
    tipoEvidencia: 'EM CRESCIMENTO',
    dataObservacao: '11/09/2026',
    tags: ['textura', 'gaze', 'algodão'],
    isDemonstracao: true,
  },
  {
    id: 'tend-8',
    titulo: 'Bordados Pontuais e Detalhes de Richelieu Moderno',
    categoria: 'detalhes' as any,
    statusDirecao: 'emergente',
    horizonte: 'proximo_ano',
    publico: ['menina', 'bebe'],
    descricao: 'Bordadinhos delicados em golas, barras e bolsos que agregam toque afetivo retrô sem pesar o custo industrial.',
    relevanciaAlphabeto: 'Identidade direta com o DNA de carinho da Alphabeto que os avós e pais valorizam intensamente nas lojas.',
    fontes: ['Alphabeto Loja Oficial', 'Fábula', 'Zara Mini'],
    nivelEvidencia: 'EVIDÊNCIA MODERADA',
    tipoEvidencia: 'EM CRESCIMENTO',
    dataObservacao: '13/09/2026',
    tags: ['bordado', 'afetivo', 'richelieu'],
    isDemonstracao: true,
  },
];

// RADAR DE CORES EM DESTAQUE
export const INITIAL_CORES_RADAR: PaletaCorItem[] = [
  {
    hex: '#E87716',
    rgb: 'rgb(232, 119, 22)',
    nome: 'Laranja Alphabeto Solar',
    familia: 'Laranjas / Terrosos',
    forca: 'alta',
    direcao: 'crescendo',
    temporada: 'Verão / Atemporal',
    aderencia: 'Alta',
    motivoAjuste: 'Cor assinatura da marca, forte apelo de energia e acolhimento.',
    pantone: 'Pantone não determinado.',
  },
  {
    hex: '#FDE047',
    rgb: 'rgb(253, 224, 71)',
    nome: 'Amarelo Manteiga Doce',
    familia: 'Amarelos',
    forca: 'alta',
    direcao: 'emergente',
    temporada: 'Primavera/Verão',
    aderencia: 'Alta',
    motivoAjuste: 'Substitui o amarelo flúor com sofisticação lúdica para bebês e primeiros passos.',
    pantone: 'Pantone não determinado.',
  },
  {
    hex: '#86EFAC',
    rgb: 'rgb(134, 239, 172)',
    nome: 'Verde Broto / Sálvia',
    familia: 'Verdes',
    forca: 'media',
    direcao: 'crescendo',
    temporada: 'Alto Verão',
    aderencia: 'Alta',
    motivoAjuste: 'Funciona como base neutra colorida excelente para contrastar com florais e frutas.',
    pantone: 'Pantone não determinado.',
  },
  {
    hex: '#F87171',
    rgb: 'rgb(248, 113, 113)',
    nome: 'Vermelho Tomatinho Suave',
    familia: 'Vermelhos / Rosados',
    forca: 'alta',
    direcao: 'crescendo',
    temporada: 'Verão',
    aderencia: 'Alta',
    motivoAjuste: 'Comercial e vibrante sem agredir visualmente. Ideal para peças de destaque.',
    pantone: 'Pantone não determinado.',
  },
  {
    hex: '#38BDF8',
    rgb: 'rgb(56, 189, 248)',
    nome: 'Azul Piscina Cristalina',
    familia: 'Azuis',
    forca: 'alta',
    direcao: 'estavel',
    temporada: 'Verão / Praia',
    aderencia: 'Alta',
    motivoAjuste: 'Pilar náutico e praiano consolidado tanto em menino quanto em menina.',
    pantone: 'Pantone não determinado.',
  },
  {
    hex: '#E2E8F0',
    rgb: 'rgb(226, 232, 240)',
    nome: 'Off-White Areia Fresca',
    familia: 'Neutros Claros',
    forca: 'alta',
    direcao: 'estavel',
    temporada: 'Todas',
    aderencia: 'Alta',
    motivoAjuste: 'Base obrigatória para respiro de fundos de estampa e peças lisas coordenadas.',
    pantone: 'Pantone não determinado.',
  },
];

// MODELOS E SILHUETAS
export const INITIAL_MODELOS_SILHUETAS: ModeloSilhuetaItem[] = [
  {
    id: 'mod-1',
    nome: 'Vestido Evasê com Babado no Decote',
    categoria: 'Vestidos',
    publico: 'menina',
    descricao: 'Modelagem clássica soltinha em A com pala confortável e babados suaves que garantem movimento ao correr.',
    tendenciaStatus: 'Consolidado Alphabeto',
    detalhesConstrucao: ['Decote redondo', 'Babado aplicado', 'Abertura traseira com botão de pressão', 'Tecido 100% algodão'],
    temporadaAlvo: 'Primavera/Verão',
  },
  {
    id: 'mod-2',
    nome: 'Conjunto Cropped Soltinho + Saia Rodada',
    categoria: 'Conjuntos',
    publico: 'menina',
    descricao: 'Comprimento seguro e infantil (sem exposição inadequada), com cós franzido elástico e laço decorativo.',
    tendenciaStatus: 'Em alta',
    detalhesConstrucao: ['Alças largas', 'Cós com elástico embutido', 'Short interno de segurança na saia'],
    temporadaAlvo: 'Alto Verão',
  },
  {
    id: 'mod-3',
    nome: 'Camiseta Boxy com Bolso Estampado',
    categoria: 'Camisetas',
    publico: 'menino',
    descricao: 'Modelagem contemporânea mais quadrada, mesclando corpo liso com bolso em tecido estampado coordenado.',
    tendenciaStatus: 'Crescendo',
    detalhesConstrucao: ['Gola em ribana elástica', 'Ombro deslocado', 'Bolso chapado com pesponto duplo'],
    temporadaAlvo: 'Verão / Meia Estação',
  },
  {
    id: 'mod-4',
    nome: 'Bermuda Saruel Leve com Cordão',
    categoria: 'Bermudas',
    publico: 'menino',
    descricao: 'Gancho ligeiramente mais baixo para liberdade total de movimentos em tecido tipo linho misto ou sarja leve.',
    tendenciaStatus: 'Em alta',
    detalhesConstrucao: ['Elástico em todo o cós', 'Cordão de algodão cru', 'Bolsos laterais faca'],
    temporadaAlvo: 'Verão',
  },
  {
    id: 'mod-5',
    nome: 'Body Vestidinho com Saia Franzida',
    categoria: 'Bebê',
    publico: 'bebe',
    descricao: 'Peça única funcional para mães que buscam o visual de vestidinho com a segurança da fralda coberta pelo body.',
    tendenciaStatus: 'Consolidado Alphabeto',
    detalhesConstrucao: ['Fechamento por botões no entrepernas', 'Gola envelope', 'Saia rodadinha em tecido estampado'],
    temporadaAlvo: 'Todas',
  },
];

// FONTES E BENCHMARKS (Com destaque absoluto para Loja Oficial Alphabeto)
export interface FonteBenchmark {
  id: string;
  nome: string;
  tipo: 'Oficial da Marca' | 'Bureau de Estilo' | 'Varejo Internacional' | 'Varejo Nacional' | 'Rede Social';
  url: string;
  descricao: string;
  disponibilidadeAuto: boolean;
  statusConexao: string;
  observacoes: string;
}

export const INITIAL_FONTES: FonteBenchmark[] = [
  {
    id: 'fonte-alphabeto',
    nome: 'Alphabeto — Loja Oficial',
    tipo: 'Oficial da Marca',
    url: 'https://www.alphabeto.com/',
    descricao: 'Fonte prioritária estratégica para entender o DNA da marca, categorias ativas, silhuetas consolidadas, linguagem de estampa e mix público.',
    disponibilidadeAuto: true,
    statusConexao: 'Disponível para Análise de DNA e Mix Público',
    observacoes: 'Acesso às informações públicas da vitrine online. Não infere dados de vendas internas confidenciais a menos que explicitamente declarado no site.',
  },
  {
    id: 'fonte-wgsn',
    nome: 'WGSN (Relatórios Internos da Equipe)',
    tipo: 'Bureau de Estilo',
    url: 'https://www.wgsn.com/',
    descricao: 'Bureau global de previsão de tendências de moda e comportamento infantil.',
    disponibilidadeAuto: false,
    statusConexao: 'Consulta automática restrita por credenciais',
    observacoes: 'Não tenta contornar logins. A equipe pode enviar legalmente PDFs e recortes de relatórios para cruzamento com o acervo Alphabeto.',
  },
  {
    id: 'fonte-zara',
    nome: 'Zara Kids',
    tipo: 'Varejo Internacional',
    url: 'https://www.zara.com/br/pt/kids-l1065.html',
    descricao: 'Referência de velocidade de tendências globais, silhuetas contemporâneas e cartela de cores sofisticada para crianças.',
    disponibilidadeAuto: true,
    statusConexao: 'Referência de Mercado Disponível',
    observacoes: 'Excelente termômetro de modelagens que saem do mercado adulto e migram para o infantil.',
  },
  {
    id: 'fonte-fabula',
    nome: 'Fábula',
    tipo: 'Varejo Nacional',
    url: 'https://www.afabula.com.br/',
    descricao: 'Referência nacional em estamparia artística, narrativa lúdica e cores expressivas na infância brasileira.',
    disponibilidadeAuto: true,
    statusConexao: 'Referência de Mercado Disponível',
    observacoes: 'Útil para comparar abordagens lúdicas e temas de fauna e flora nacional.',
  },
  {
    id: 'fonte-farm',
    nome: 'FARM Rio',
    tipo: 'Varejo Nacional',
    url: 'https://www.farmrio.com.br/',
    descricao: 'Pioneira em identidade tropical, maxi-estampas e riqueza de cores no design brasileiro.',
    disponibilidadeAuto: true,
    statusConexao: 'Referência de Mercado Disponível',
    observacoes: 'Serve de inspiração de energia e temas tropicais adaptados para a delicadeza infantil Alphabeto.',
  },
];

// ANÁLISE DE ESTAMPA EXEMPLO DEMONSTRATIVO (Baseado na estampa Tomatinhos da solicitação)
export const INITIAL_ANALISES_EXEMPLO: AnaliseEstampaResultado[] = [
  {
    id: 'analise-demo-1',
    nomeEstampa: 'Tomatinhos da Horta Lúdica',
    imagemUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&auto=format&fit=crop&q=80',
    dataAnalise: '14/09/2026',
    tema: 'Horta & Frutas do Quintal',
    temporada: 'Verão',
    publicoDesejado: 'menina',
    categoriaDesejada: 'Vestido e Conjunto',
    observacoes: 'Estampa corrida com tomatinhos vermelhinhos, folhas verde sálvia e fundo off-white.',
    favorita: true,
    recomendacao: 'APOSTAR COM AJUSTES',
    aderenciaTendencia: 'Alta',
    potencialComercial: 'Alto',
    resumoParecer: 'Excelente afinidade com a identidade solar da Alphabeto. O tema de frutinhas segue em alta comercial no mercado infantil, com forte oportunidade de coordenado.',
    scores: {
      trendScore: 86,
      commercialScore: 91,
      alphabetoFit: 94,
      originalityScore: 78,
      productApplicationScore: 89,
      colorScore: 88,
    },
    leituraVisual: {
      estiloIlustracao: 'Ilustração vetorial com contorno orgânico e pintura aquarelada suave',
      temaPrincipal: 'Frutas / Horta Lúdica',
      elementosChave: ['Tomates maduros', 'Galhinhos verdes', 'Flores amarelas de tomateiro', 'Gotículas de orvalho'],
      escala: 'Média',
      densidade: 'Equilibrada',
      faixaEtaria: 'Menina 2–10 anos',
      sensacaoVisual: 'Frescor, doçura infantil, energia solar e aconchego afetivo.',
    },
    paletaCores: [
      {
        hex: '#E03E3E',
        rgb: 'rgb(224, 62, 62)',
        nome: 'Vermelho Tomate Maduro',
        familia: 'Vermelhos',
        forca: 'alta',
        direcao: 'crescendo',
        temporada: 'Verão',
        aderencia: 'Alta',
        motivoAjuste: 'Reduzir levemente a saturação (10%) para deixar o visual mais delicado.',
        pantone: 'Pantone não determinado.',
      },
      {
        hex: '#609966',
        rgb: 'rgb(96, 153, 102)',
        nome: 'Verde Rama Suave',
        familia: 'Verdes',
        forca: 'media',
        direcao: 'emergente',
        temporada: 'Verão',
        aderencia: 'Alta',
        motivoAjuste: 'Equilíbrio perfeito de contraste com o vermelho.',
        pantone: 'Pantone não determinado.',
      },
      {
        hex: '#FDFCF7',
        rgb: 'rgb(253, 252, 247)',
        nome: 'Off-White Algodão Natural',
        familia: 'Neutros',
        forca: 'alta',
        direcao: 'estavel',
        temporada: 'Todas',
        aderencia: 'Alta',
        motivoAjuste: 'Permite respiro e leitura limpa dos motivos.',
        pantone: 'Pantone não determinado.',
      },
      {
        hex: '#F9D949',
        rgb: 'rgb(249, 217, 73)',
        nome: 'Amarelo Flor de Tomate',
        familia: 'Amarelos',
        forca: 'baixa',
        direcao: 'crescendo',
        temporada: 'Verão',
        aderencia: 'Alta',
        motivoAjuste: 'Ponto de luz delicado nos detalhes menores.',
        pantone: 'Pantone não determinado.',
      },
    ],
    aderenciaCoresTexto: 'Alta aderência. Três das quatro famílias de cor principais coincidem com os relatórios de cores em crescimento para o Verão.',
    oQueAlteraria: [
      'Reduzir levemente a saturação do vermelho (cerca de 10%) para suavizar a leitura visual.',
      'Aumentar o respiro entre os cachos de tomates em 15% para dar mais leveza ao caimento em vestidos.',
      'Suavizar o traço das folhas para torná-lo ainda mais afetuoso e menos gráfico rígido.',
    ],
    oQueManteria: [
      'Manter a presença das florzinhas amarelas: são o diferencial de riqueza lúdica da estampa.',
      'Manter o fundo off-white claro: garante frescor térmico e versatilidade de combinação.',
      'Manter a escala média: adapta-se tanto a tamanhos de bebê quanto infantil maior.',
    ],
    oQueEvitaria: [
      'Evitar adicionar motivos secundários pesados (ex: cestas, toalhas xadrez misturadas no mesmo rapport).',
      'Evitar aplicar em tecidos sintéticos brilhantes; priorizar gaze de algodão, tricoline ou viscose leve.',
      'Evitar reduzir demais a escala para não virar um falso liso confuso de longe.',
    ],
    pecasSugeridas: [
      {
        nome: 'Vestido Evasê Franzido com Babado na Manga',
        compatibilidade: 94,
        justificativa: 'A escala média e a continuidade do rapport ganham vida no movimento rodado da saia.',
        aplicacaoRecomendada: 'Estampa corrida na peça inteira com viés liso verde na gola.',
      },
      {
        nome: 'Conjunto Blusa Alça Larga + Short Soltinho',
        compatibilidade: 88,
        justificativa: 'Item campeão de vendas no alto verão Alphabeto para o dia a dia e passeios.',
        aplicacaoRecomendada: 'Blusa estampada com short liso em verde sálvia, ou conjunto todo estampado.',
      },
      {
        nome: 'Body Saia para Bebê Menina',
        compatibilidade: 92,
        justificativa: 'Forte apelo para presente de família; mães amam temas de frutinhas para primeiros meses.',
        aplicacaoRecomendada: 'Saia e babados estampados com corpinho liso bordadinho.',
      },
      {
        nome: 'Camiseta Boxy Menina',
        compatibilidade: 63,
        justificativa: 'Funcionaria melhor como detalhe localizado ou combinada com bermuda lisa.',
        aplicacaoRecomendada: 'Estampa localizada no peito ou bolso chapado contrastante.',
      },
    ],
    ideiaCoordenado: {
      coresLisas: ['#609966 (Verde Rama)', '#F9D949 (Amarelo Suave)', '#FDFCF7 (Off-White)'],
      segundaEstampaSugerida: 'Microprint xadrez vichy delicado em verde sálvia e off-white.',
      acabamentosRecomendados: ['Bordadinho picueta vermelho na barra', 'Botões de madeira natural', 'Laço de fita gorgurão verde'],
      sugestaoMix: 'Permite criar uma cápsula completa: 1 vestido rodado, 1 conjunto blusa + shortinho vichy, 1 body bebê e 1 chapéu bucket dupla face.',
    },
    comparacaoAlphabeto: {
      linguagemSemelhanteNoMix: 'PARCIALMENTE',
      grauNovidade: 'Médio',
      possivelRepeticao: 'Baixa',
      analiseMix: 'A Alphabeto possui tradição em frutinhas clássicas (morangos e cerejas), mas o tomateiro campestre traz um frescor rústico-chic inédito para a temporada atual.',
      oportunidadeDestaque: 'Excelente oportunidade de vitrine de abertura de coleção de Verão com apelo de natureza e vida ao ar livre.',
    },
    evidencias: {
      nivel: 'EVIDÊNCIA FORTE',
      status: 'EM CRESCIMENTO',
      fontesUtilizadas: [
        'Alphabeto Loja Oficial (Observação de mix público)',
        'Zara Kids Summer Collection',
        'WGSN Kids Prints Direction',
      ],
    },
  },
];

// CHAVES DE STORAGE LOCAL
export const STORAGE_ANALISES_KEY = 'alphaflux_tendencias_analises_v1';
export const STORAGE_MOODBOARDS_KEY = 'alphaflux_tendencias_moodboards_v1';
export const STORAGE_BRIEFINGS_KEY = 'alphaflux_tendencias_briefings_v1';
export const STORAGE_PRINTS_KEY = 'alphaflux_tendencias_prints_v1';

export function getStoredAnalises(): AnaliseEstampaResultado[] {
  try {
    const raw = localStorage.getItem(STORAGE_ANALISES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('Falha ao carregar análises de estampas salvas', e);
  }
  return INITIAL_ANALISES_EXEMPLO;
}

export function saveStoredAnalises(analises: AnaliseEstampaResultado[]) {
  try {
    localStorage.setItem(STORAGE_ANALISES_KEY, JSON.stringify(analises));
  } catch (e) {
    console.warn('Falha ao salvar análises no localStorage', e);
  }
}

export const INITIAL_CORES = INITIAL_CORES_RADAR;
export const INITIAL_ANALISE_DEMO = INITIAL_ANALISES_EXEMPLO[0];

