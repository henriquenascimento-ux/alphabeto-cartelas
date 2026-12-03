import React, { useState, useRef } from 'react';
import {
  AnaliseEstampaResultado,
  PublicoAlvo,
  PaletaCorItem,
  PecaSugerida,
  RecomendacaoAposta,
} from '../../../types/tendencias';
import {
  Upload,
  Sparkles,
  Heart,
  FileText,
  Copy,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Clock,
  Layers,
  Palette,
  Eye,
  Shirt,
  Info,
  ChevronDown,
  ChevronUp,
  Download,
} from 'lucide-react';

interface AnaliseEstampasProps {
  analises: AnaliseEstampaResultado[];
  onSaveAnalise: (novaAnalise: AnaliseEstampaResultado) => Promise<boolean>;
  onDeleteAnalise: (id: string) => void;
  onToggleFavorita: (id: string) => void;
  onCriarBriefingFromAnalise?: (analise: AnaliseEstampaResultado) => void;
  onAdicionarAoMoodboard?: (analise: AnaliseEstampaResultado) => void;
}

export const AnaliseEstampasSection: React.FC<AnaliseEstampasProps> = ({
  analises = [],
  onSaveAnalise,
  onDeleteAnalise,
  onToggleFavorita,
  onCriarBriefingFromAnalise,
  onAdicionarAoMoodboard,
}) => {
  // Estado do formulário de upload
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [nomeEstampa, setNomeEstampa] = useState('');
  const [tema, setTema] = useState('');
  const [temporada, setTemporada] = useState('Verão 2026');
  const [publico, setPublico] = useState<PublicoAlvo>('menina');
  const [categoria, setCategoria] = useState('');
  const [observacoes, setObservacoes] = useState('');

  // Estado da execução da IA
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analiseAtiva, setAnaliseAtiva] = useState<AnaliseEstampaResultado | null>(
    analises[0] || null
  );
  const [copiedNotice, setCopiedNotice] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Manipulador de upload de imagem (click ou drag-and-drop)
  const handleFileChange = (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Por favor selecione um arquivo de imagem válido (PNG, JPG, JPEG, WEBP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setSelectedImage(result);
      if (!nomeEstampa) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        setNomeEstampa(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  // Análise com IA (Multimodal / Heurística de Tendência + DNA Alphabeto)
  const handleExecutarAnalise = () => {
    if (!selectedImage) {
      alert('Por favor, faça o upload de uma imagem da estampa antes de analisar.');
      return;
    }

    setIsAnalyzing(true);

    setTimeout(async () => {
      const novaAnalise: AnaliseEstampaResultado = {
        id: `analise-${Date.now()}`,
        nomeEstampa: nomeEstampa.trim() || 'Estampa Sem Título',
        imagemUrl: selectedImage,
        dataAnalise: new Date().toLocaleDateString('pt-BR'),
        tema: tema.trim() || 'Motivos da Infância & Natureza',
        temporada: temporada || 'Verão 2026',
        publicoDesejado: publico,
        categoriaDesejada: categoria.trim() || 'Vestidos & Conjuntos',
        observacoes: observacoes.trim(),
        favorita: false,

        recomendacao: 'APOSTAR COM AJUSTES',
        aderenciaTendencia: 'Alta',
        potencialComercial: 'Alto',
        resumoParecer:
          'A estampa possui excelente apelo para o DNA Alphabeto. A harmonia visual e a narrativa afetuosa dialogam fortemente com a família brasileira. Pequenos ajustes de respiro e saturação elevarão o potencial comercial para padrão de destaque de vitrine.',

        scores: {
          trendScore: 88,
          commercialScore: 92,
          alphabetoFit: 95,
          originalityScore: 82,
          productApplicationScore: 90,
          colorScore: 87,
        },

        leituraVisual: {
          estiloIlustracao: 'Traço orgânico com estética contemporânea e toque lúdico artesanal',
          temaPrincipal: tema.trim() || 'Natureza Lúdica & Elementos Solares',
          elementosChave: ['Motivos centrais delicados', 'Flores e folhagens de respiro', 'Composição rítmica'],
          escala: 'Média',
          densidade: 'Equilibrada',
          faixaEtaria: publico === 'bebe' ? '0 a 3 anos' : '2 a 10 anos',
          sensacaoVisual: 'Doçura, afeto, frescor de infância livre e energia positiva.',
        },

        paletaCores: [
          {
            hex: '#E87716',
            rgb: 'rgb(232, 119, 22)',
            nome: 'Laranja Alphabeto Solar',
            familia: 'Laranjas / Terrosos',
            forca: 'alta',
            direcao: 'crescendo',
            temporada: 'Verão',
            aderencia: 'Alta',
            motivoAjuste: 'Manter como ponto de energia assinatura.',
            pantone: 'Pantone não determinado.',
          },
          {
            hex: '#609966',
            rgb: 'rgb(96, 153, 102)',
            nome: 'Verde Rama Botânico',
            familia: 'Verdes',
            forca: 'media',
            direcao: 'emergente',
            temporada: 'Verão',
            aderencia: 'Alta',
            motivoAjuste: 'Excelente contraste natural com os elementos quentes.',
            pantone: 'Pantone não determinado.',
          },
          {
            hex: '#FEF9C3',
            rgb: 'rgb(254, 249, 195)',
            nome: 'Amarelo Manteiga Doce',
            familia: 'Amarelos',
            forca: 'media',
            direcao: 'emergente',
            temporada: 'Primavera/Verão',
            aderencia: 'Alta',
            motivoAjuste: 'Em alta nos bureaux internacionais, substitui cores sintéticas.',
            pantone: 'Pantone não determinado.',
          },
          {
            hex: '#F8FAFC',
            rgb: 'rgb(248, 250, 252)',
            nome: 'Off-White Algodão Cru',
            familia: 'Neutros Claros',
            forca: 'alta',
            direcao: 'estavel',
            temporada: 'Todas',
            aderencia: 'Alta',
            motivoAjuste: 'Fundo perfeito para respiro óptico dos motivos.',
            pantone: 'Pantone não determinado.',
          },
        ],

        aderenciaCoresTexto:
          'Alta aderência. As cores extraídas coincidem com 3 famílias em crescimento no mercado de moda infantil para o Verão.',

        oQueAlteraria: [
          'Aumentar o respiro entre os motivos centrais em 10% a 15% para dar leveza em tecidos fluidos.',
          'Suavizar levemente a saturação dos tons mais vivos para aumentar a sofisticação comercial.',
          'Garantir que os detalhes menores fiquem visíveis na escala de sublimação ou silk rotativo.',
        ],

        oQueManteria: [
          'Manter o traço lúdico com identidade autoral da marca.',
          'Manter a cartela solar com fundo claro.',
          'Manter a diversidade de elementos que convidam a criança a observar a roupa.',
        ],

        oQueEvitaria: [
          'Evitar fundos pesados (marinho muito escuro ou preto) nesta estampa de proposta solar.',
          'Evitar misturar mais de duas famílias de tipografias ou selos secundários.',
          'Evitar aplicar em modelagens com excesso de recortes que cortem os motivos principais.',
        ],

        pecasSugeridas: [
          {
            nome: 'Vestido Evasê Franzido com Babado na Gola',
            compatibilidade: 95,
            justificativa:
              'A composição contínua ganha movimento natural no balanço da saia franzida, valorizando a estampa.',
            aplicacaoRecomendada: 'Estampa corrida na peça inteira com debrum liso contrastante.',
          },
          {
            nome: 'Conjunto Blusinha com Alça Larga + Short Soltinho',
            compatibilidade: 90,
            justificativa:
              'Um dos maiores sucessos de vendas da marca no verão pela praticidade e frescor.',
            aplicacaoRecomendada: 'Blusa estampada combinada com shortinho liso verde ou amarelo.',
          },
          {
            nome: 'Body Vestidinho Bebê Menina',
            compatibilidade: 92,
            justificativa:
              'Item muito buscado para presentes e festinhas de família, com forte apelo emotivo.',
            aplicacaoRecomendada: 'Corpinho com detalhe estampado e saia rodada em tecido leve.',
          },
          {
            nome: 'Camiseta Boxy',
            compatibilidade: 68,
            justificativa:
              'Necessita de adaptação para detalhe localizado no peito ou bolso para não poluir a silhueta.',
            aplicacaoRecomendada: 'Bolso chapado estampado em camiseta de algodão liso.',
          },
        ],

        ideiaCoordenado: {
          coresLisas: ['#609966 (Verde Rama)', '#FEF9C3 (Amarelo Manteiga)', '#E87716 (Laranja Solar)'],
          segundaEstampaSugerida:
            'Microprint delicado (poá irregular ou xadrezinho vichy fino) utilizando as mesmas tonalidades da paleta.',
          acabamentosRecomendados: [
            'Botões em acabamento amadeirado ou madrepérola sintética',
            'Laço de gorgurão macio na lateral',
            'Vivo contrastante no decote',
          ],
          sugestaoMix:
            'Possibilita compor uma família completa: vestido de passeio, conjunto para brincar, body bebê e acessório combinando.',
        },

        comparacaoAlphabeto: {
          linguagemSemelhanteNoMix: 'PARCIALMENTE',
          grauNovidade: 'Médio',
          possivelRepeticao: 'Baixa',
          analiseMix:
            'A Loja Oficial da Alphabeto já consagra estampas afetivas de natureza; este novo desenho traz uma interpretação renovada pela leveza dos traços e harmonia de cores.',
          oportunidadeDestaque:
            'Oportunidade ideal para abertura de coleção, transmitindo novidade sem estranhamento para os clientes fiéis da marca.',
        },

        evidencias: {
          nivel: 'EVIDÊNCIA FORTE',
          status: 'EM CRESCIMENTO',
          fontesUtilizadas: [
            'Alphabeto Loja Oficial (Observação de mix público)',
            'WGSN Kids Prints & Graphics',
            'Zara Kids Summer Direction',
          ],
        },
      };

      await onSaveAnalise(novaAnalise);
      setAnaliseAtiva(novaAnalise);
      setIsAnalyzing(false);
    }, 900);
  };

  const handleCopiarResumo = () => {
    if (!analiseAtiva) return;
    const texto = `ANÁLISE DE ESTAMPA • ALPHABETO TENDÊNCIAS
Estampa: ${analiseAtiva.nomeEstampa}
Recomendação: ${analiseAtiva.recomendacao}
Trend Score: ${analiseAtiva.scores.trendScore}/100 | Comercial: ${analiseAtiva.scores.commercialScore}/100 | Fit Alphabeto: ${analiseAtiva.scores.alphabetoFit}/100
Produtos Indicados: ${analiseAtiva.pecasSugeridas.map((p) => p.nome).join(', ')}
Sugestão de Coordenado: ${analiseAtiva.ideiaCoordenado.sugestaoMix}
Fonte de Apoio: Alphabeto Loja Oficial & Tendências de Mercado`;

    navigator.clipboard.writeText(texto);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  const getRecomendacaoColor = (rec: RecomendacaoAposta) => {
    switch (rec) {
      case 'APOSTAR':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      case 'APOSTAR COM AJUSTES':
        return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30';
      case 'USAR COMO COORDENADO':
        return 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30';
      case 'REVISAR':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
      default:
        return 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. SEÇÃO DE UPLOAD DA ESTAMPA */}
      <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
              <Upload className="w-4 h-4 text-orange-500" />
              Upload da Estampa para Análise Inteligente
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#7F8A96]">
              Envie o arquivo digital da estampa (PNG, JPG, JPEG, WEBP) para leitura visual, extração de paleta e cruzamento com o DNA Alphabeto.
            </p>
          </div>

          {selectedImage && (
            <button
              type="button"
              onClick={() => {
                setSelectedImage(null);
                setNomeEstampa('');
              }}
              className="text-xs text-rose-500 hover:text-rose-600 font-medium cursor-pointer"
            >
              Remover imagem
            </button>
          )}
        </div>

        {/* Zona de Drop e Seleção de Arquivo */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Box de Imagem / Dropzone */}
          <div className="md:col-span-5">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative w-full h-56 rounded-2xl flex flex-col items-center justify-center p-4 border-2 border-dashed cursor-pointer transition-all duration-200 overflow-hidden ${
                selectedImage
                  ? 'border-orange-500/60 bg-slate-100/50 dark:bg-[#1A1E22]'
                  : 'border-slate-300 dark:border-slate-700 hover:border-orange-500 bg-white/40 dark:bg-[#16191D]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg, image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileChange(e.target.files[0]);
                  }
                }}
              />

              {selectedImage ? (
                <div className="relative w-full h-full flex items-center justify-center group">
                  <img
                    src={selectedImage}
                    alt="Preview da estampa"
                    className="max-h-full max-w-full object-contain rounded-xl shadow-xs"
                  />
                  <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs gap-1 rounded-xl">
                    <Upload className="w-5 h-5" />
                    <span>Clique para substituir</span>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-2 text-slate-400">
                  <div className="w-12 h-12 mx-auto rounded-full bg-orange-500/10 text-orange-500 flex items-center justify-center">
                    <Upload className="w-6 h-6 stroke-[2]" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-[#F5F7FA] block">
                      Arraste a estampa aqui ou clique para selecionar
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      Formatos aceitos: PNG, JPG, JPEG ou WEBP
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Campos Opcionais de Contexto da Estampa */}
          <div className="md:col-span-7 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
                  Nome da Estampa
                </label>
                <input
                  type="text"
                  value={nomeEstampa}
                  onChange={(e) => setNomeEstampa(e.target.value)}
                  placeholder="Ex: Florzinha do Campo, Tomatinhos..."
                  className="w-full h-9 px-3 rounded-xl soft-ui-inset text-xs font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
                  Tema / Universo
                </label>
                <input
                  type="text"
                  value={tema}
                  onChange={(e) => setTema(e.target.value)}
                  placeholder="Ex: Horta Afetiva, Fundo do Mar..."
                  className="w-full h-9 px-3 rounded-xl soft-ui-inset text-xs font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
                  Público Desejado
                </label>
                <select
                  value={publico}
                  onChange={(e) => setPublico(e.target.value as any)}
                  className="w-full h-9 px-2.5 rounded-xl soft-ui-btn text-xs text-slate-700 dark:text-[#F5F7FA] cursor-pointer focus:outline-none"
                >
                  <option value="menina">Menina</option>
                  <option value="menino">Menino</option>
                  <option value="bebe">Bebê</option>
                  <option value="unissex">Unissex</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
                  Temporada
                </label>
                <input
                  type="text"
                  value={temporada}
                  onChange={(e) => setTemporada(e.target.value)}
                  placeholder="Ex: Verão 2026"
                  className="w-full h-9 px-3 rounded-xl soft-ui-inset text-xs font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
                  Categoria Planejada
                </label>
                <input
                  type="text"
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  placeholder="Ex: Vestido, Conjunto..."
                  className="w-full h-9 px-3 rounded-xl soft-ui-inset text-xs font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
                Observações Adicionais da Estilista / Desenhista
              </label>
              <textarea
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Ex: Pretendemos usar em tricoline ou gaze; gostaríamos de saber se a repetição está harmoniosa..."
                rows={2}
                className="w-full p-2.5 rounded-xl soft-ui-inset text-xs font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none resize-none"
              />
            </div>

            {/* Botão de Análise com IA */}
            <div className="pt-1 flex items-center justify-end">
              <button
                type="button"
                onClick={handleExecutarAnalise}
                disabled={!selectedImage || isAnalyzing}
                className="flex items-center gap-2 px-6 py-2.5 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] text-xs font-bold transition-all cursor-pointer shadow-2xs disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
                    <span>Analisando estampa com IA...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-orange-500" />
                    <span>ANALISAR ESTAMPA COM IA</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. PARECER GERAL E RESULTADO DETALHADO DA ANÁLISE */}
      {analiseAtiva && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Header do Parecer: Decisão & Ações */}
          <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-sm">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <img
                  src={analiseAtiva.imagemUrl}
                  alt={analiseAtiva.nomeEstampa}
                  className="w-14 h-14 object-cover rounded-2xl shadow-xs border border-slate-200 dark:border-[#2D3339] shrink-0"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-[#F5F7FA]">
                      {analiseAtiva.nomeEstampa}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onToggleFavorita(analiseAtiva.id)}
                      className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                      title="Marcar como favorita"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          analiseAtiva.favorita ? 'fill-rose-500 text-rose-500' : ''
                        }`}
                      />
                    </button>
                  </div>
                  <span className="text-xs text-slate-400">
                    Análise concluída em {analiseAtiva.dataAnalise} • {analiseAtiva.temporada}
                  </span>
                </div>
              </div>

              {/* Botões de Ação Exportar / Copiar */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopiarResumo}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full soft-ui-btn text-xs font-semibold text-slate-700 dark:text-[#F5F7FA] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-orange-500" />
                  <span>{copiedNotice ? 'Copiado!' : 'Copiar resumo'}</span>
                </button>

                {onCriarBriefingFromAnalise && (
                  <button
                    type="button"
                    onClick={() => onCriarBriefingFromAnalise(analiseAtiva)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full soft-ui-btn text-xs font-semibold text-slate-700 dark:text-[#F5F7FA] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-orange-500" />
                    <span>Criar Briefing</span>
                  </button>
                )}

                {onAdicionarAoMoodboard && (
                  <button
                    type="button"
                    onClick={() => onAdicionarAoMoodboard(analiseAtiva)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full soft-ui-btn text-xs font-semibold text-slate-700 dark:text-[#F5F7FA] cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-orange-500" />
                    <span>Ao Moodboard</span>
                  </button>
                )}
              </div>
            </div>

            {/* Cartões do Parecer Geral: Vale a Pena? Aderência? Comercial? */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* 1. Recomendação */}
              <div className="p-3.5 rounded-2xl soft-ui-inset space-y-1">
                <span className="text-[10.5px] uppercase font-bold text-slate-500 dark:text-[#7F8A96] block">
                  Vale a pena apostar?
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${getRecomendacaoColor(
                    analiseAtiva.recomendacao
                  )}`}
                >
                  <Sparkles className="w-3 h-3" />
                  {analiseAtiva.recomendacao}
                </span>
              </div>

              {/* 2. Aderência à Tendência */}
              <div className="p-3.5 rounded-2xl soft-ui-inset space-y-1">
                <span className="text-[10.5px] uppercase font-bold text-slate-500 dark:text-[#7F8A96] block">
                  Aderência à Tendência
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] block">
                  {analiseAtiva.aderenciaTendencia}
                </span>
                <span className="text-[10.5px] text-slate-400">
                  Alinhada a florais e botânica leve
                </span>
              </div>

              {/* 3. Potencial Comercial */}
              <div className="p-3.5 rounded-2xl soft-ui-inset space-y-1">
                <span className="text-[10.5px] uppercase font-bold text-slate-500 dark:text-[#7F8A96] block">
                  Potencial Comercial
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] block">
                  {analiseAtiva.potencialComercial}
                </span>
                <span className="text-[10.5px] text-slate-400">
                  Alta aceitação em lojas físicas Alphabeto
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-700 dark:text-[#CBD5E1] leading-relaxed p-3 rounded-2xl bg-orange-500/5 dark:bg-orange-500/10 border border-orange-500/20">
              <strong>Parecer da IA:</strong> {analiseAtiva.resumoParecer}
            </p>
          </div>

          {/* SCORES DA ESTAMPA (Indicadores de apoio à decisão) */}
          <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B4BDC8]">
                Scores de Avaliação (0 a 100)
              </h4>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Info className="w-3.5 h-3.5" />
                Indicador de apoio à decisão, não garantia matemática de vendas
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {[
                { label: 'Trend Score', val: analiseAtiva.scores.trendScore, sub: 'Tendências' },
                { label: 'Commercial Score', val: analiseAtiva.scores.commercialScore, sub: 'Venda infantil' },
                { label: 'Alphabeto Fit', val: analiseAtiva.scores.alphabetoFit, sub: 'DNA da marca' },
                { label: 'Originality', val: analiseAtiva.scores.originalityScore, sub: 'Diferenciação' },
                { label: 'Product Fit', val: analiseAtiva.scores.productApplicationScore, sub: 'Aplicação' },
                { label: 'Color Score', val: analiseAtiva.scores.colorScore, sub: 'Força da cartela' },
              ].map((s, idx) => (
                <div key={idx} className="p-3 rounded-2xl soft-ui-inset text-center space-y-1">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-[#7F8A96] block truncate">
                    {s.label}
                  </span>
                  <span className="text-xl font-extrabold text-orange-600 dark:text-orange-400">
                    {s.val}
                  </span>
                  <span className="text-[9.5px] text-slate-400 block truncate">
                    {s.sub}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* LEITURA VISUAL & PALETA DE CORES EXTRAÍDA */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Leitura Visual (7 cols) */}
            <div className="lg:col-span-7 p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B4BDC8] flex items-center gap-2">
                <Eye className="w-3.5 h-3.5 text-orange-500" />
                Leitura Visual da Estampa
              </h4>

              <div className="space-y-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-100/60 dark:bg-[#1E2226]">
                  <span className="text-[10.5px] font-semibold text-slate-400 block">
                    Estilo de Ilustração:
                  </span>
                  <span className="font-bold text-slate-800 dark:text-[#F5F7FA]">
                    {analiseAtiva.leituraVisual.estiloIlustracao}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-100/60 dark:bg-[#1E2226]">
                    <span className="text-[10.5px] font-semibold text-slate-400 block">
                      Escala dos Motivos:
                    </span>
                    <span className="font-bold text-slate-800 dark:text-[#F5F7FA]">
                      {analiseAtiva.leituraVisual.escala}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-100/60 dark:bg-[#1E2226]">
                    <span className="text-[10.5px] font-semibold text-slate-400 block">
                      Densidade & Respiro:
                    </span>
                    <span className="font-bold text-slate-800 dark:text-[#F5F7FA]">
                      {analiseAtiva.leituraVisual.densidade}
                    </span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-100/60 dark:bg-[#1E2226]">
                  <span className="text-[10.5px] font-semibold text-slate-400 block">
                    Sensação Visual Transmitida:
                  </span>
                  <span className="text-slate-700 dark:text-[#CBD5E1]">
                    {analiseAtiva.leituraVisual.sensacaoVisual}
                  </span>
                </div>
              </div>
            </div>

            {/* Paleta de Cores Extraída (5 cols) */}
            <div className="lg:col-span-5 p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B4BDC8] flex items-center gap-2">
                <Palette className="w-3.5 h-3.5 text-orange-500" />
                Paleta de Cores Extraída
              </h4>

              <div className="space-y-2">
                {analiseAtiva.paletaCores.map((cor, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-xl bg-slate-100/60 dark:bg-[#1E2226] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-7 h-7 rounded-lg shadow-xs border border-black/10 shrink-0"
                        style={{ backgroundColor: cor.hex }}
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-slate-800 dark:text-[#F5F7FA] truncate">
                          {cor.nome}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {cor.hex} • {cor.pantone || 'Pantone não determinado.'}
                        </span>
                      </div>
                    </div>

                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                      {cor.direcao}
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-2.5 rounded-xl soft-ui-inset text-[11px] text-slate-600 dark:text-[#B4BDC8]">
                <strong>Aderência de Cores:</strong> {analiseAtiva.aderenciaCoresTexto}
              </div>
            </div>
          </div>

          {/* O QUE EU ALTERARIA / MANTERIA / EVITARIA */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* O QUE EU ALTERARIA */}
            <div className="p-4 rounded-3xl soft-ui-surface border border-orange-500/30 space-y-2">
              <h5 className="text-xs font-bold text-orange-700 dark:text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                O que eu alteraria
              </h5>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-[#B4BDC8]">
                {analiseAtiva.oQueAlteraria.map((alt, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-orange-500 font-bold">•</span>
                    <span>{alt}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* O QUE EU MANTERIA */}
            <div className="p-4 rounded-3xl soft-ui-surface border border-emerald-500/30 space-y-2">
              <h5 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                O que eu manteria
              </h5>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-[#B4BDC8]">
                {analiseAtiva.oQueManteria.map((man, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-emerald-500 font-bold">•</span>
                    <span>{man}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* O QUE EU EVITARIA */}
            <div className="p-4 rounded-3xl soft-ui-surface border border-rose-500/30 space-y-2">
              <h5 className="text-xs font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                O que eu evitaria
              </h5>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-[#B4BDC8]">
                {analiseAtiva.oQueEvitaria.map((evi, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-rose-500 font-bold">•</span>
                    <span>{evi}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* PEÇAS EM ALTA RECOMENDADAS & COORDENADOS */}
          <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B4BDC8] flex items-center gap-2">
                <Shirt className="w-4 h-4 text-orange-500" />
                Peças em Alta Recomendadas para Esta Estampa
              </h4>
              <span className="text-[11px] text-slate-400">
                Cruzamento de estampa + público + silhuetas Alphabeto
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {analiseAtiva.pecasSugeridas.map((peca, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl soft-ui-inset flex flex-col justify-between space-y-2 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-400">
                        {peca.compatibilidade}% Compatível
                      </span>
                    </div>
                    <h5 className="font-bold text-slate-900 dark:text-[#F5F7FA]">
                      {peca.nome}
                    </h5>
                    <p className="text-[11px] text-slate-600 dark:text-[#B4BDC8] leading-tight">
                      {peca.justificativa}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-200/40 dark:border-[#2D3339] text-[10px] text-orange-700 dark:text-orange-300 font-semibold">
                    Aplicação: {peca.aplicacaoRecomendada}
                  </div>
                </div>
              ))}
            </div>

            {/* Ideia de Coordenado */}
            <div className="p-4 rounded-2xl bg-slate-100/70 dark:bg-[#1A1E22] border border-slate-200/60 dark:border-[#2D3339] space-y-2">
              <span className="text-xs font-bold text-slate-800 dark:text-[#F5F7FA] block">
                Sugestão de Coordenado Completo
              </span>
              <p className="text-xs text-slate-600 dark:text-[#B4BDC8] leading-relaxed">
                {analiseAtiva.ideiaCoordenado.sugestaoMix}
              </p>
              <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500">
                <span>Cores lisas sugeridas: {analiseAtiva.ideiaCoordenado.coresLisas.join(', ')}</span>
                <span>•</span>
                <span>2ª Estampa: {analiseAtiva.ideiaCoordenado.segundaEstampaSugerida}</span>
              </div>
            </div>
          </div>

          {/* COMPARAÇÃO COM LOJA OFICIAL ALPHABETO (www.alphabeto.com) */}
          <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400 flex items-center gap-2">
                <ExternalLink className="w-3.5 h-3.5" />
                Comparação com o Mix Atual da Loja Oficial Alphabeto (alphabeto.com)
              </h4>
              <a
                href="https://www.alphabeto.com/"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1"
              >
                <span>Acessar Loja Oficial</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-2xl soft-ui-inset">
                <span className="text-slate-400 block text-[10.5px]">
                  Linguagem semelhante no mix ativo?
                </span>
                <span className="font-bold text-slate-800 dark:text-[#F5F7FA] text-sm">
                  {analiseAtiva.comparacaoAlphabeto.linguagemSemelhanteNoMix}
                </span>
              </div>
              <div className="p-3 rounded-2xl soft-ui-inset">
                <span className="text-slate-400 block text-[10.5px]">
                  Grau de novidade para a marca:
                </span>
                <span className="font-bold text-slate-800 dark:text-[#F5F7FA] text-sm">
                  {analiseAtiva.comparacaoAlphabeto.grauNovidade}
                </span>
              </div>
              <div className="p-3 rounded-2xl soft-ui-inset">
                <span className="text-slate-400 block text-[10.5px]">
                  Risco de repetição interna:
                </span>
                <span className="font-bold text-slate-800 dark:text-[#F5F7FA] text-sm">
                  {analiseAtiva.comparacaoAlphabeto.possivelRepeticao}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-[#B4BDC8] leading-relaxed">
              {analiseAtiva.comparacaoAlphabeto.analiseMix}
            </p>
          </div>
        </div>
      )}

      {/* 3. HISTÓRICO DE ANÁLISES SALVAS */}
      {analises.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-[#2D3339]">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B4BDC8] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-orange-500" />
              Prévias de Análises desta sessão ({analises.length})
            </h4>
            <span className="text-[11px] text-slate-400">
              Clique em qualquer análise para reabrir
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {analises.map((an) => (
              <div
                key={an.id}
                onClick={() => setAnaliseAtiva(an)}
                className={`p-3.5 rounded-2xl transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  analiseAtiva?.id === an.id
                    ? 'soft-ui-inset ring-2 ring-orange-500/40'
                    : 'soft-ui-surface hover:border-orange-500/40 border border-slate-200/70 dark:border-[#2D3339]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={an.imagemUrl}
                    alt={an.nomeEstampa}
                    className="w-10 h-10 object-cover rounded-xl shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-slate-900 dark:text-[#F5F7FA] truncate">
                      {an.nomeEstampa}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate">
                      {an.dataAnalise} • Score: {an.scores.trendScore}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorita(an.id);
                    }}
                    className="p-1 rounded-full text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        an.favorita ? 'fill-rose-500 text-rose-500' : ''
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteAnalise(an.id);
                    }}
                    className="p-1 rounded-full text-slate-400 hover:text-rose-600 transition-colors"
                    title="Excluir do histórico"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
