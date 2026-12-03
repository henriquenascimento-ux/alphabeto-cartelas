import React, { useState, useMemo } from 'react';
import { ReferenceItem, MovementRecord } from '../types';
import {
  X,
  History,
  Search,
  Clock,
  User,
  ArrowRight,
  Filter,
  Layers,
  FileText,
  Bookmark,
  Image as ImageIcon,
  CheckCircle2,
  Calendar,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface HistoryModalProps {
  item: ReferenceItem | null;
  isOpen: boolean;
  onClose: () => void;
  movements: MovementRecord[];
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  item,
  isOpen,
  onClose,
  movements,
}) => {
  const [activeTab, setActiveTab] = useState<
    | 'movimentacao_modelo'
    | 'movimentacao_fichas'
    | 'alteracoes'
    | 'marcacoes'
    | 'marcacoes_campos'
    | 'imagens'
  >('movimentacao_modelo');

  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

  // Filter movements for this reference or default to sample if not yet moved
  const itemMovements = useMemo(() => {
    if (!item) return [];
    return movements.filter(
      (m) =>
        m.referenceId === item.id
    );
  }, [movements, item?.id]);

  const filteredMovements = useMemo(() => {
    return itemMovements.filter(
      (m) =>
        m.etapa.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.subetapa && m.subetapa.toLowerCase().includes(searchQuery.toLowerCase())) ||
        m.usuario.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [itemMovements, searchQuery]);

  // Reset page when search or tab changes
  const totalPages = Math.ceil(filteredMovements.length / itemsPerPage) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedMovements = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * itemsPerPage;
    return filteredMovements.slice(startIdx, startIdx + itemsPerPage);
  }, [filteredMovements, safeCurrentPage, itemsPerPage]);

  if (!isOpen || !item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-6 bg-slate-900/40 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-6xl h-auto max-h-[92vh] soft-ui-modal rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Soft UI */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-[#2D3339] shrink-0 bg-transparent">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl soft-ui-inset flex items-center justify-center text-orange-500 font-bold">
              <Clock className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F7FA] tracking-tight flex items-center gap-2">
                Históricos • Ref. {item.ref}
                <span className="text-xs font-medium text-slate-400 dark:text-[#7F8A96]">
                  ({item.descComercial})
                </span>
              </h2>
              <p className="text-[11.5px] text-slate-500 dark:text-[#7F8A96] font-medium">
                Auditoria de rastreabilidade temporal e movimentação entre setores têxteis
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-[#7F8A96] dark:hover:text-[#F5F7FA] soft-ui-btn rounded-full transition-colors cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4 stroke-[2]" />
          </button>
        </div>

        {/* Tab Navigation matching Soft UI Capsule style */}
        <div className="px-6 py-3 border-b border-slate-200/60 dark:border-[#2D3339] shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 p-1 soft-ui-inset rounded-full w-max text-xs font-medium">
            <button
              onClick={() => {
                setActiveTab('movimentacao_modelo');
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'movimentacao_modelo'
                  ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <History className={`w-3.5 h-3.5 ${activeTab === 'movimentacao_modelo' ? 'text-orange-500' : ''}`} />
              <span>Movimentação Modelo</span>
            </button>
            <button
              onClick={() => {
                setActiveTab('movimentacao_fichas');
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'movimentacao_fichas'
                  ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <FileText className={`w-3.5 h-3.5 ${activeTab === 'movimentacao_fichas' ? 'text-orange-500' : ''}`} />
              <span>Fichas Físicas</span>
            </button>
            <button
              onClick={() => {
                setActiveTab('alteracoes');
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'alteracoes'
                  ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <Clock className={`w-3.5 h-3.5 ${activeTab === 'alteracoes' ? 'text-orange-500' : ''}`} />
              <span>Alterações</span>
            </button>
            <button
              onClick={() => {
                setActiveTab('marcacoes');
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'marcacoes'
                  ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${activeTab === 'marcacoes' ? 'text-orange-500' : ''}`} />
              <span>Marcações</span>
            </button>
            <button
              onClick={() => {
                setActiveTab('marcacoes_campos');
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'marcacoes_campos'
                  ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <Layers className={`w-3.5 h-3.5 ${activeTab === 'marcacoes_campos' ? 'text-orange-500' : ''}`} />
              <span>Campos</span>
            </button>
            <button
              onClick={() => {
                setActiveTab('imagens');
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'imagens'
                  ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                  : 'text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <ImageIcon className={`w-3.5 h-3.5 ${activeTab === 'imagens' ? 'text-orange-500' : ''}`} />
              <span>Imagens</span>
            </button>
          </div>
        </div>

        {/* Toolbar with Filtro e Resumo */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200/60 dark:border-[#2D3339] text-xs shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Filtrar por etapa, subetapa ou usuário..."
                className="pl-8.5 pr-3 py-1.5 rounded-full soft-ui-inset text-slate-800 dark:text-[#F5F7FA] placeholder-slate-400 dark:placeholder-[#7F8A96] text-xs focus:outline-none w-64 sm:w-80 transition-all font-normal"
              />
            </div>
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                className="px-3 py-1.5 rounded-full soft-ui-btn text-slate-600 dark:text-[#B4BDC8] font-medium transition-colors cursor-pointer text-xs"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="text-[11.5px] text-slate-500 dark:text-[#7F8A96] font-medium">
            {filteredMovements.length} {filteredMovements.length === 1 ? 'evento registrado' : 'eventos registrados'}
          </div>
        </div>

        {/* Tab 1: Movimentação do Modelo (Table Sem Scroll Vertical Visível, Espaçosa e Fluida) */}
        {activeTab === 'movimentacao_modelo' && (
          <div className="p-6 flex-1 flex flex-col justify-start">
            <div className="border border-slate-200/70 dark:border-[#2D3339] rounded-2xl overflow-hidden shadow-xs bg-white/60 dark:bg-[#15181B]/80 flex flex-col">
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/60 dark:bg-[#1E2227] text-slate-500 dark:text-[#7F8A96] font-bold border-b border-slate-200/70 dark:border-[#2D3339] text-[11px] uppercase tracking-tight">
                    <tr>
                      <th className="py-3 px-4 min-w-[125px]">Dt. Entrada</th>
                      <th className="py-3 px-4 min-w-[125px]">Dt. Saída</th>
                      <th className="py-3 px-4 min-w-[110px]">Tempo Parado</th>
                      <th className="py-3 px-4 min-w-[90px]">Apuração</th>
                      <th className="py-3 px-4 min-w-[100px]">Status</th>
                      <th className="py-3 px-4 min-w-[140px]">Usuário</th>
                      <th className="py-3 px-4 min-w-[220px]">Etapa / Subetapa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#252B31]">
                    {paginatedMovements.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-14 text-center text-slate-400 dark:text-[#7F8A96] text-xs font-medium">
                          Nenhum registro encontrado para os critérios de busca.
                        </td>
                      </tr>
                    ) : (
                      paginatedMovements.map((mov) => (
                        <tr
                          key={mov.id}
                          className="hover:bg-orange-50/40 dark:hover:bg-[#20252B] transition-colors"
                        >
                          <td className="py-3 px-4 font-mono text-slate-700 dark:text-[#B4BDC8] text-[11.5px]">{mov.dtEntrada}</td>
                          <td className="py-3 px-4 font-mono text-slate-400 dark:text-[#7F8A96] text-[11.5px]">{mov.dtSaida}</td>
                          <td className="py-3 px-4 font-mono font-bold text-orange-600 dark:text-orange-400 text-[11.5px]">
                            {mov.tempoParado}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-400 dark:text-[#7F8A96] text-[11.5px]">{mov.apuracao}</td>
                          <td className="py-3 px-4">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50">
                              {mov.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-800 dark:text-[#F5F7FA]">
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shadow-xs" />
                              <span>{mov.usuario}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-[#F5F7FA]">
                              {mov.etapa}{' '}
                              {mov.subetapa && (
                                <span className="text-orange-600 dark:text-orange-400 font-medium">/ {mov.subetapa}</span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-[#7F8A96] flex items-center gap-2 mt-0.5 font-medium">
                              <span>Mensagem: {mov.mensagem}</span>
                              <span>•</span>
                              <span>Partes: {mov.partes}</span>
                              <span>•</span>
                              <span>Estorno: {mov.estorno ? 'Sim' : 'Desmarcado'}</span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Movimentação das Fichas */}
        {activeTab === 'movimentacao_fichas' && (
          <div className="p-8 text-center text-slate-500 text-xs space-y-4 flex-1 flex flex-col justify-center items-center">
            <div className="w-14 h-14 rounded-2xl bg-orange-50 dark:bg-orange-950/40 flex items-center justify-center text-orange-600 dark:text-orange-400 border border-orange-200/50 shadow-2xs">
              <FileText className="w-7 h-7" />
            </div>
            <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
              Controle de emissão e trânsito da Ficha Técnica física na fábrica
            </p>
            <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              Ficha Técnica impressa sob guarda da modelista Cida e encaminhada para o setor de Silk com aprovação da estilista Carolina.
            </p>
          </div>
        )}

        {/* Tab 3: Alterações */}
        {activeTab === 'alteracoes' && (
          <div className="p-6 space-y-3 text-xs flex-1 overflow-y-auto subtle-scroll">
            <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800 flex items-start gap-3 shadow-2xs">
              <Clock className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-900 dark:text-slate-200">
                  Alteração de grade aprovada pela coordenação (Marcela)
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Grade ajustada de 600 para 650 peças para atender demanda da Loja Virtual Alphabeto.
                </div>
                <div className="text-[10px] text-slate-400 mt-1.5 font-mono">
                  10/09/2026 14:15 - adm / Marcela
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Marcações */}
        {activeTab === 'marcacoes' && (
          <div className="p-6 space-y-3 text-xs flex-1 overflow-y-auto subtle-scroll">
            <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800 flex items-center justify-between shadow-2xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Prioridade de Lote Especial</span>
              <span className="px-3 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80 text-[10px] font-bold">
                ALTA
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800 flex items-center justify-between shadow-2xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Mostruário Coleção Verão 27/28</span>
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">
                LIBERADO
              </span>
            </div>
          </div>
        )}

        {/* Tab 5: Marcações de Campos */}
        {activeTab === 'marcacoes_campos' && (
          <div className="p-6 text-xs text-slate-600 dark:text-slate-400 space-y-3 flex-1 overflow-y-auto subtle-scroll">
            <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800 shadow-2xs">
              <span className="text-slate-900 dark:text-white font-semibold">Campo [Desenho Silk]:</span> Alterado por Henrique Nascimento em 27/08/2026.
            </div>
            <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800 shadow-2xs">
              <span className="text-slate-900 dark:text-white font-semibold">Campo [Tecido]:</span> Definido como 1/2 malha e ribana por Cida em 03/08/2026.
            </div>
          </div>
        )}

        {/* Tab 6: Imagens */}
        {activeTab === 'imagens' && (
          <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1 overflow-y-auto subtle-scroll">
            <div className="rounded-2xl overflow-hidden border border-slate-200/60 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 space-y-2 shadow-2xs">
              <img
                src={item.imageUrl}
                alt="Original"
                className="w-full h-36 object-cover rounded-xl"
              />
              <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-300">
                382c0eimage.jpg
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                29/07/2026 - Carolina
              </div>
            </div>
          </div>
        )}

        {/* Footer com Paginação Discreta e Elegante em Soft UI */}
        <div className="px-6 py-3.5 border-t border-slate-200/70 dark:border-[#2D3339] text-xs text-slate-500 dark:text-[#7F8A96] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11.5px] font-medium flex items-center gap-2">
            <span>
              Página {safeCurrentPage} de {totalPages}
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="text-slate-400 dark:text-[#7F8A96]">
              {filteredMovements.length === 0
                ? 'Nenhum registro'
                : `Mostrando ${(safeCurrentPage - 1) * itemsPerPage + 1}–${Math.min(
                    safeCurrentPage * itemsPerPage,
                    filteredMovements.length
                  )} de ${filteredMovements.length} eventos`}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {activeTab === 'movimentacao_modelo' && totalPages > 1 && (
              <div className="flex items-center gap-1 soft-ui-inset p-0.5 rounded-full">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage <= 1}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium text-slate-600 dark:text-[#B4BDC8] disabled:opacity-30 disabled:cursor-not-allowed soft-ui-btn transition-colors flex items-center gap-1 cursor-pointer"
                  title="Página anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Anterior</span>
                </button>

                <div className="flex items-center gap-1 px-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPage(p)}
                      className={`w-6 h-6 rounded-full text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center ${
                        safeCurrentPage === p
                          ? 'bg-white dark:bg-[#1C2024] border border-orange-500 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                          : 'text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safeCurrentPage >= totalPages}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium text-slate-600 dark:text-[#B4BDC8] disabled:opacity-30 disabled:cursor-not-allowed soft-ui-btn transition-colors flex items-center gap-1 cursor-pointer"
                  title="Próxima página"
                >
                  <span className="hidden sm:inline">Próximo</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-1.5 rounded-full soft-ui-btn text-slate-800 dark:text-[#F5F7FA] font-semibold transition-colors cursor-pointer text-xs"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
