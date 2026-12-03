import React, { useState } from 'react';
import {
  TendenciaItem,
  TendenciaHorizonte,
  NivelEvidencia,
} from '../../../types/tendencias';
import {
  Sparkles,
  TrendingUp,
  Clock,
  Filter,
  CheckCircle2,
  AlertTriangle,
  ArrowDownRight,
  Compass,
  Info,
  Layers,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';

interface RadarSectionProps {
  tendencias?: TendenciaItem[];
  onSelectTendencia?: (item: TendenciaItem) => void;
  onNavigateToPesquisa?: (termo?: string) => void;
}

export const RadarSection: React.FC<RadarSectionProps> = ({
  tendencias = [],
  onSelectTendencia,
  onNavigateToPesquisa,
}) => {
  const [horizonteAtivo, setHorizonteAtivo] = useState<TendenciaHorizonte>('proxima_temporada');
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('todas');
  const [selectedTendenciaModal, setSelectedTendenciaModal] = useState<TendenciaItem | null>(null);

  // Filtragem defensiva
  const itemsFiltrados = (tendencias || []).filter((item) => {
    if (!item) return false;
    const matchHorizonte = item.horizonte === horizonteAtivo;
    const matchCategoria = categoriaFiltro === 'todas' || item.categoria === categoriaFiltro;
    return matchHorizonte && matchCategoria;
  });

  const horizontesConfig = [
    { id: 'agora', label: 'AGORA', desc: 'Em alta no varejo e vitrines imediatas' },
    { id: 'proxima_temporada', label: 'PRÓXIMA TEMPORADA', desc: 'Foco no desenvolvimento ativo da coleção' },
    { id: 'proximo_ano', label: 'PRÓXIMO ANO', desc: 'Sinais emergentes para planejamento antecipado' },
    { id: 'longo_prazo', label: 'LONGO PRAZO', desc: 'Macrotendências e mudanças de comportamento' },
  ];

  const categorias = [
    { id: 'todas', label: 'Todas as categorias' },
    { id: 'estampas', label: 'Prints & Estampas' },
    { id: 'cores', label: 'Cores' },
    { id: 'modelos', label: 'Modelos & Silhuetas' },
    { id: 'materiais', label: 'Materiais & Texturas' },
    { id: 'temas', label: 'Temas & Histórias' },
  ];

  const getStatusBadge = (status: TendenciaItem['statusDirecao']) => {
    switch (status) {
      case 'alta':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
            <TrendingUp className="w-3 h-3" /> Em alta
          </span>
        );
      case 'emergente':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30">
            <Sparkles className="w-3 h-3" /> Emergente
          </span>
        );
      case 'perdendo_forca':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
            <ArrowDownRight className="w-3 h-3" /> Perdendo força
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-[#23282D] text-slate-700 dark:text-[#B4BDC8]">
            Atemporal
          </span>
        );
    }
  };

  const getEvidenciaBadge = (evidencia: NivelEvidencia) => {
    switch (evidencia) {
      case 'EVIDÊNCIA FORTE':
        return (
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            {evidencia}
          </span>
        );
      case 'EVIDÊNCIA MODERADA':
        return (
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            {evidencia}
          </span>
        );
      default:
        return (
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {evidencia}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner de Identificação Transparente: Dados de Demonstração */}
      <div className="p-3.5 rounded-2xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 flex items-start gap-3">
        <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
          <Info className="w-3.5 h-3.5" />
        </div>
        <div className="text-xs space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-amber-800 dark:text-amber-300">
              MODO DEMONSTRAÇÃO ATIVO
            </span>
            <span className="text-[10px] px-2 py-0.2 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 font-semibold">
              Dados simulados para validação da equipe Alphabeto
            </span>
          </div>
          <p className="text-slate-600 dark:text-[#B4BDC8] text-[11px] leading-relaxed">
            As tendências aqui listadas representam hipóteses baseadas em benchmarks abertos de mercado (incluindo observação da{' '}
            <strong className="text-orange-700 dark:text-orange-300">Loja Oficial Alphabeto</strong>) e estão estruturadas com seus respectivos níveis de evidência.
          </p>
        </div>
      </div>

      {/* Seletor de Horizonte Temporal */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#7F8A96] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-orange-500" />
            Horizonte de Pesquisa
          </h3>
          <span className="text-[11px] text-slate-400">
            Selecione para focar a análise temporal
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {horizontesConfig.map((h) => {
            const isSelected = horizonteAtivo === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => setHorizonteAtivo(h.id as TendenciaHorizonte)}
                className={`p-3.5 rounded-2xl text-left transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'soft-ui-inset ring-2 ring-orange-500/40 bg-white/40 dark:bg-[#1A1E22]'
                    : 'soft-ui-btn hover:border-orange-500/30'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span
                    className={`text-xs font-bold ${
                      isSelected ? 'text-orange-700 dark:text-orange-400' : 'text-slate-800 dark:text-[#F5F7FA]'
                    }`}
                  >
                    {h.label}
                  </span>
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                  )}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-[#7F8A96] line-clamp-2 leading-tight">
                  {h.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Barra de Filtros de Categoria */}
      <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
          <span className="text-[11px] font-semibold text-slate-400 mr-1 flex items-center gap-1 shrink-0">
            <Filter className="w-3 h-3 text-orange-500" /> Filtro:
          </span>
          {categorias.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoriaFiltro(c.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-all cursor-pointer ${
                categoriaFiltro === c.id
                  ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                  : 'soft-ui-btn text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-400 font-medium">
          {itemsFiltrados.length} tendências encontradas
        </div>
      </div>

      {/* Grid de Tendências no Horizonte Selecionado */}
      {itemsFiltrados.length === 0 ? (
        <div className="p-12 text-center rounded-3xl soft-ui-surface border border-slate-200/60 dark:border-[#2D3339] space-y-2">
          <Compass className="w-8 h-8 text-slate-400 mx-auto stroke-[1.5]" />
          <h4 className="text-sm font-bold text-slate-700 dark:text-[#F5F7FA]">
            Nenhuma tendência encontrada para este filtro
          </h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Experimente selecionar outro horizonte temporal ou categoria no topo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {itemsFiltrados.map((item) => (
            <div
              key={item.id}
              onClick={() => setSelectedTendenciaModal(item)}
              className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] hover:border-orange-500/40 transition-all duration-200 cursor-pointer flex flex-col justify-between group space-y-3 shadow-xs hover:shadow-md"
            >
              <div className="space-y-2.5">
                {/* Header do Card */}
                <div className="flex items-start justify-between gap-2">
                  {getStatusBadge(item.statusDirecao)}
                  <span className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-[#23282D] text-slate-600 dark:text-[#B4BDC8]">
                    {item.categoria}
                  </span>
                </div>

                {/* Título & Descrição */}
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-snug">
                    {item.titulo}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-[#B4BDC8] mt-1.5 leading-relaxed line-clamp-3">
                    {item.descricao}
                  </p>
                </div>

                {/* Box de Afinidade Alphabeto */}
                <div className="p-2.5 rounded-2xl soft-ui-inset space-y-1">
                  <div className="text-[10px] font-bold text-orange-700 dark:text-orange-300 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Oportunidade para Alphabeto:
                  </div>
                  <p className="text-[11px] text-slate-700 dark:text-[#CBD5E1] leading-tight">
                    {item.relevanciaAlphabeto}
                  </p>
                </div>
              </div>

              {/* Rodapé do Card com Evidências e Fontes */}
              <div className="pt-2 border-t border-slate-200/60 dark:border-[#2D3339] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[9.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/50 dark:bg-[#23282D] text-slate-600 dark:text-[#7F8A96]">
                    {item.tipoEvidencia}
                  </span>
                  {getEvidenciaBadge(item.nivelEvidencia)}
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="truncate max-w-[180px]">
                    Fontes: {item.fontes.join(', ')}
                  </span>
                  <span className="flex items-center gap-0.5 text-orange-600 dark:text-orange-400 font-semibold group-hover:translate-x-0.5 transition-transform">
                    Ver detalhes <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Detalhes da Tendência */}
      {selectedTendenciaModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setSelectedTendenciaModal(null)}
        >
          <div
            className="w-full max-w-xl soft-ui-modal rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto subtle-scroll animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/60 dark:border-[#2D3339] pb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {getStatusBadge(selectedTendenciaModal.statusDirecao)}
                  {getEvidenciaBadge(selectedTendenciaModal.nivelEvidencia)}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {selectedTendenciaModal.titulo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTendenciaModal(null)}
                className="w-8 h-8 rounded-full soft-ui-btn flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <h5 className="font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição Completa da Tendência
                </h5>
                <p className="text-slate-600 dark:text-[#B4BDC8] leading-relaxed">
                  {selectedTendenciaModal.descricao}
                </p>
              </div>

              <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
                <h5 className="font-bold text-orange-700 dark:text-orange-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Aplicação e DNA Alphabeto
                </h5>
                <p className="text-slate-700 dark:text-[#CBD5E1] leading-relaxed">
                  {selectedTendenciaModal.relevanciaAlphabeto}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#1E2226]">
                  <span className="text-slate-400 block mb-0.5">Público Sugerido:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 uppercase">
                    {selectedTendenciaModal.publico.join(', ')}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#1E2226]">
                  <span className="text-slate-400 block mb-0.5">Tipo de Evidência:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {selectedTendenciaModal.tipoEvidencia}
                  </span>
                </div>
              </div>

              <div>
                <h5 className="font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Fontes e Benchmarks Verificados
                </h5>
                <ul className="space-y-1">
                  {selectedTendenciaModal.fontes.map((f, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-1.5 text-slate-600 dark:text-[#B4BDC8]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200/60 dark:border-[#2D3339]">
              <button
                type="button"
                onClick={() => {
                  setSelectedTendenciaModal(null);
                  if (onNavigateToPesquisa) {
                    onNavigateToPesquisa(selectedTendenciaModal.titulo);
                  }
                }}
                className="px-4 py-2 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] text-xs font-semibold cursor-pointer shadow-2xs flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                <span>Pesquisar desdobramentos com IA</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
