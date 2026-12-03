import React, { useState, useMemo } from 'react';
import { ReferenceItem, SectorConfig, MovementRecord, SectorId } from '../../types';
import {
  generateReportData,
  exportReportToExcel,
} from '../../utils/reportUtils';
import {
  X,
  FileSpreadsheet,
  Download,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square,
  Search,
  Check,
  Layers,
  Sparkles,
  AlertCircle,
  Table as TableIcon,
  Filter,
} from 'lucide-react';

interface ColecaoPlanejadoRealizadoModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: ReferenceItem[];
  sectors: SectorConfig[];
  movements: MovementRecord[];
}

export const ColecaoPlanejadoRealizadoModal: React.FC<ColecaoPlanejadoRealizadoModalProps> = ({
  isOpen,
  onClose,
  items,
  sectors,
  movements,
}) => {

  // 1. Extrair coleções únicas reais do sistema
  const allAvailableCollections = useMemo(() => {
    const set = new Set<string>();
    items.forEach((it) => {
      set.add(it.colecao || 'Coleção Geral');
    });
    // Garantir que coleções padrão também apareçam se houver itens ou se existirem no sistema
    if (set.size === 0) set.add('Coleção Geral');
    return Array.from(set).sort();
  }, [items]);

  // 2. Extrair grupos únicos de etapas a partir de sectors reais
  const sectorsByGroup = useMemo(() => {
    const map = new Map<string, SectorConfig[]>();
    // Manter ordenação oficial
    const sorted = [...sectors].sort((a, b) => a.order - b.order);

    for (const sec of sorted) {
      const grp = sec.group || 'Outras Etapas';
      const list = map.get(grp);
      if (list) {
        list.push(sec);
      } else {
        map.set(grp, [sec]);
      }
    }
    return map;
  }, [sectors]);

  // 3. Estados de Seleção e Configuração
  const [selectedCollections, setSelectedCollections] = useState<string[]>(() => [
    ...allAvailableCollections,
  ]);
  const [selectedSectorIds, setSelectedSectorIds] = useState<SectorId[]>(() =>
    sectors.map((s) => s.id)
  );
  const [isDetailed, setIsDetailed] = useState(false);
  const [activeTab, setActiveTab] = useState<'etapas' | 'colecoes' | 'previa'>('previa');

  // Estado de busca na aba de coleções
  const [collectionSearch, setCollectionSearch] = useState('');

  // Grupos colapsados/expandidos no accordion de etapas
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    sectorsByGroup.forEach((_, grp) => {
      init[grp] = true;
    });
    return init;
  });

  const [isExporting, setIsExporting] = useState(false);

  // 4. Agrupamento ordenado de setores selecionados (mantendo a ordem oficial de sectors)
  const orderedSelectedSectors = useMemo(() => {
    const set = new Set(selectedSectorIds);
    return sectors.filter((s) => set.has(s.id)).sort((a, b) => a.order - b.order);
  }, [sectors, selectedSectorIds]);

  // 5. Cálculo dos dados reais do relatório via utilitário
  const reportData = useMemo(() => {
    return generateReportData(
      items,
      movements,
      sectors,
      selectedCollections,
      orderedSelectedSectors.map((s) => s.id)
    );
  }, [items, movements, sectors, selectedCollections, orderedSelectedSectors]);

  // 6. Contagem de modelos processados
  const totalProcessedModels = useMemo(() => {
    return reportData.collections.reduce((acc, c) => acc + c.totalModelos, 0);
  }, [reportData]);

  // Handlers para seleção de setores
  const handleToggleSector = (id: SectorId) => {
    setSelectedSectorIds((prev) =>
      prev.includes(id) ? prev.filter((sId) => sId !== id) : [...prev, id]
    );
  };

  const handleSelectAllSectors = () => {
    setSelectedSectorIds(sectors.map((s) => s.id));
  };

  const handleClearSectors = () => {
    setSelectedSectorIds([]);
  };

  const handleToggleGroup = (groupName: string) => {
    const groupSectors = sectorsByGroup.get(groupName) || [];
    const groupIds = groupSectors.map((s) => s.id);
    const allSelected = groupIds.every((id) => selectedSectorIds.includes(id));

    if (allSelected) {
      // Desmarcar todos do grupo
      setSelectedSectorIds((prev) => prev.filter((id) => !groupIds.includes(id)));
    } else {
      // Marcar todos do grupo
      setSelectedSectorIds((prev) => Array.from(new Set([...prev, ...groupIds])));
    }
  };

  const toggleGroupAccordion = (groupName: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupName]: !prev[groupName],
    }));
  };

  // Handlers para seleção de coleções
  const handleToggleCollection = (colName: string) => {
    setSelectedCollections((prev) =>
      prev.includes(colName) ? prev.filter((c) => c !== colName) : [...prev, colName]
    );
  };

  const handleSelectAllCollections = () => {
    setSelectedCollections([...allAvailableCollections]);
  };

  const handleClearCollections = () => {
    setSelectedCollections([]);
  };

  // Handler de Exportação Excel (.xlsx)
  const handleDownloadExcel = () => {
    if (selectedCollections.length === 0 || orderedSelectedSectors.length === 0) {
      return;
    }
    setIsExporting(true);
    setTimeout(() => {
      try {
        exportReportToExcel({
          reportData,
          selectedSectors: orderedSelectedSectors,
          isDetailed,
        });
      } finally {
        setIsExporting(false);
      }
    }, 80);
  };

  // Coleções filtradas pela busca
  const filteredCollections = useMemo(() => {
    if (!collectionSearch.trim()) return allAvailableCollections;
    const q = collectionSearch.toLowerCase();
    return allAvailableCollections.filter((c) => c.toLowerCase().includes(q));
  }, [allAvailableCollections, collectionSearch]);

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-7xl h-[92vh] bg-white dark:bg-[#1C2024] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col z-10 opacity-100 animate-in zoom-in-95 duration-150 font-['Plus_Jakarta_Sans',sans-serif]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ======================================================== */}
        {/* 1. HEADER DO MODAL DE RELATÓRIO                         */}
        {/* ======================================================== */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1C2024] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/10 dark:bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0 shadow-2xs">
              <FileSpreadsheet className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F5F7FA] tracking-tight">
                  Relatório — Coleção Planejado / Realizado
                </h2>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/30">
                  OFICIAL
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#7F8A96] font-medium">
                Acompanhamento real de modelos, entradas, saídas e cancelamentos por etapas fabris
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-[#23282D] dark:hover:bg-[#2A3036] rounded-full transition-colors cursor-pointer apple-press"
              title="Fechar relatório"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 2. BARRA DE CONTROLE SUPERIOR (Switch Detalhado & Abas)  */}
        {/* ======================================================== */}
        <div className="px-6 py-3 bg-[#F8FAFC] dark:bg-[#171A1E] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Navegação de Abas Soft UI */}
          <div className="flex items-center p-0.5 rounded-full soft-ui-inset">
            <button
              type="button"
              onClick={() => setActiveTab('previa')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'previa'
                  ? 'soft-ui-surface text-slate-900 dark:text-white shadow-2xs font-extrabold'
                  : 'text-slate-500 dark:text-[#7F8A96] hover:text-slate-800 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5 text-orange-500" />
              <span>Prévia dos Dados</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('etapas')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'etapas'
                  ? 'soft-ui-surface text-slate-900 dark:text-white shadow-2xs font-extrabold'
                  : 'text-slate-500 dark:text-[#7F8A96] hover:text-slate-800 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-orange-500" />
              <span>Etapas / Subetapas</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {orderedSelectedSectors.length}/{sectors.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('colecoes')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'colecoes'
                  ? 'soft-ui-surface text-slate-900 dark:text-white shadow-2xs font-extrabold'
                  : 'text-slate-500 dark:text-[#7F8A96] hover:text-slate-800 dark:hover:text-[#F5F7FA]'
              }`}
            >
              <Filter className="w-3.5 h-3.5 text-orange-500" />
              <span>Coleções</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {selectedCollections.length}/{allAvailableCollections.length}
              </span>
            </button>
          </div>

          {/* Toggle: [ ] Detalhado com Referências */}
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer select-none group">
              <div
                onClick={() => setIsDetailed(!isDetailed)}
                className={`w-9 h-5 rounded-full transition-colors relative flex items-center p-0.5 cursor-pointer ${
                  isDetailed ? 'bg-orange-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    isDetailed ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-800 dark:text-[#F5F7FA] group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                  Detalhado com Referências
                </span>
                <span className="text-[10px] text-slate-400 dark:text-[#7F8A96]">
                  {isDetailed
                    ? 'Exibindo cada referência e suas datas reais de passagem'
                    : 'Modo resumo agregado por coleção'}
                </span>
              </div>
            </label>

            {/* Botão Rápido Download Excel */}
            <button
              type="button"
              onClick={handleDownloadExcel}
              disabled={selectedCollections.length === 0 || orderedSelectedSectors.length === 0 || isExporting}
              className="flex items-center gap-2 px-4 py-2 rounded-full soft-ui-btn-primary font-bold text-xs shadow-2xs transition-all cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed"
              title="Exportar planilha .xlsx oficial"
            >
              <Download className="w-3.5 h-3.5 text-orange-500 stroke-[2.5]" />
              <span className="text-slate-800 dark:text-[#F5F7FA]">
                {isExporting ? 'Gerando Excel...' : 'DOWNLOAD EXCEL'}
              </span>
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 3. CONTEÚDO PRINCIPAL (BASEADO NA ABA ATIVA)             */}
        {/* ======================================================== */}
        <div className="flex-1 overflow-hidden flex flex-col bg-white dark:bg-[#1C2024]">
          {/* ---------------------------------------------------- */}
          {/* ABA 1: PRÉVIA DOS DADOS (Tabela Interativa)          */}
          {/* ---------------------------------------------------- */}
          {activeTab === 'previa' && (
            <div className="flex-1 w-full overflow-auto subtle-scroll p-4">
              {selectedCollections.length === 0 || orderedSelectedSectors.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-3">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                    Nenhuma etapa ou coleção selecionada
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md">
                    Selecione ao menos uma etapa e uma coleção nas abas superiores para visualizar a
                    projeção dos dados e gerar a planilha.
                  </p>
                </div>
              ) : (
                <div className="inline-block min-w-full align-middle border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
                  <table className="min-w-full border-collapse text-left text-xs font-normal">
                    {/* CABEÇALHO DOIS NÍVEIS */}
                    <thead>
                      {/* Nível 1 */}
                      <tr className="bg-[#F3F4F6] dark:bg-[#171A1E] text-slate-700 dark:text-slate-300 font-bold border-b border-slate-300 dark:border-slate-700">
                        <th
                          rowSpan={2}
                          className="px-4 py-2.5 border-r border-slate-300 dark:border-slate-700 sticky left-0 bg-[#F3F4F6] dark:bg-[#171A1E] z-20 min-w-[220px]"
                        >
                          {isDetailed ? 'Coleção / Referência' : 'Coleção'}
                        </th>
                        <th
                          rowSpan={2}
                          className="px-3 py-2.5 text-center border-r border-slate-300 dark:border-slate-700 min-w-[110px]"
                        >
                          Total Planejado
                        </th>
                        <th
                          rowSpan={2}
                          className="px-3 py-2.5 text-center border-r border-slate-300 dark:border-slate-700 min-w-[100px]"
                        >
                          Total Modelos
                        </th>
                        <th
                          rowSpan={2}
                          className="px-3 py-2.5 text-center border-r border-slate-300 dark:border-slate-700 min-w-[130px]"
                        >
                          Em Desenv.
                        </th>
                        <th
                          rowSpan={2}
                          className="px-3 py-2.5 text-center border-r border-slate-300 dark:border-slate-700 min-w-[110px]"
                        >
                          Concluído
                        </th>
                        <th
                          rowSpan={2}
                          className="px-3 py-2.5 text-center border-r-2 border-slate-400 dark:border-slate-600 min-w-[110px]"
                        >
                          Cancelado
                        </th>

                        {/* Etapas Selecionadas (Span 3 colunas) */}
                        {orderedSelectedSectors.map((sector) => (
                          <th
                            key={sector.id}
                            colSpan={3}
                            className="px-3 py-2 text-center border-r-2 border-slate-300 dark:border-slate-700 font-bold uppercase tracking-wider text-[11px] bg-slate-200/60 dark:bg-[#20252B]"
                          >
                            <div className="flex items-center justify-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: sector.color || '#E87716' }}
                              />
                              <span className="truncate max-w-[180px]">{sector.name}</span>
                            </div>
                          </th>
                        ))}
                      </tr>

                      {/* Nível 2 */}
                      <tr className="bg-[#EAECEF] dark:bg-[#1C2024] text-slate-600 dark:text-slate-400 font-semibold text-[10px] border-b border-slate-300 dark:border-slate-700">
                        {orderedSelectedSectors.map((sector) => (
                          <React.Fragment key={`sub-${sector.id}`}>
                            <th className="px-2 py-1.5 text-center border-r border-slate-200 dark:border-slate-800 min-w-[70px]">
                              Entrada
                            </th>
                            <th className="px-2 py-1.5 text-center border-r border-slate-200 dark:border-slate-800 min-w-[70px]">
                              Saída
                            </th>
                            <th className="px-2 py-1.5 text-center border-r-2 border-slate-300 dark:border-slate-700 min-w-[70px]">
                              Cancelado
                            </th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>

                    {/* CORPO DA TABELA */}
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono text-xs">
                      {reportData.collections.map((col) => {
                        const details = reportData.detailsByCollection[col.collectionName] || [];

                        return (
                          <React.Fragment key={col.collectionId}>
                            {/* Linha Resumo da Coleção */}
                            <tr className="bg-orange-500/5 hover:bg-orange-500/10 dark:bg-orange-950/20 dark:hover:bg-orange-950/30 font-bold text-slate-900 dark:text-white transition-colors">
                              <td className="px-4 py-3 sticky left-0 bg-white/95 dark:bg-[#1C2024]/95 border-r border-slate-200 dark:border-slate-800 z-10 font-sans">
                                <div className="flex items-center gap-2">
                                  <span className="w-2.5 h-2.5 rounded-sm bg-orange-500" />
                                  <span>{col.collectionName}</span>
                                </div>
                              </td>
                              <td className="px-3 py-3 text-center border-r border-slate-200 dark:border-slate-800 text-slate-400">
                                {col.totalPlanejado !== null ? col.totalPlanejado : '—'}
                              </td>
                              <td className="px-3 py-3 text-center border-r border-slate-200 dark:border-slate-800 font-extrabold text-slate-900 dark:text-white">
                                {col.totalModelos}
                              </td>
                              <td className="px-3 py-3 text-center border-r border-slate-200 dark:border-slate-800 text-blue-600 dark:text-blue-400 font-bold">
                                {col.totalEmDesenvolvimento}
                              </td>
                              <td className="px-3 py-3 text-center border-r border-slate-200 dark:border-slate-800 text-emerald-600 dark:text-emerald-400 font-bold">
                                {col.totalConcluido}
                              </td>
                              <td className="px-3 py-3 text-center border-r-2 border-slate-400 dark:border-slate-600 text-rose-600 dark:text-rose-400 font-bold">
                                {col.totalCancelado}
                              </td>

                              {/* Colunas dos Setores (Quantidades Agregadas) */}
                              {orderedSelectedSectors.map((sec) => {
                                const secData = col.sectorData[sec.id] || {
                                  entradas: 0,
                                  saidas: 0,
                                  cancelados: 0,
                                };
                                return (
                                  <React.Fragment key={`val-${col.collectionId}-${sec.id}`}>
                                    <td className="px-2 py-3 text-center border-r border-slate-200 dark:border-slate-800">
                                      {secData.entradas > 0 ? (
                                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                          {secData.entradas}
                                        </span>
                                      ) : (
                                        <span className="text-slate-300 dark:text-slate-600">0</span>
                                      )}
                                    </td>
                                    <td className="px-2 py-3 text-center border-r border-slate-200 dark:border-slate-800">
                                      {secData.saidas > 0 ? (
                                        <span className="text-blue-600 dark:text-blue-400 font-bold">
                                          {secData.saidas}
                                        </span>
                                      ) : (
                                        <span className="text-slate-300 dark:text-slate-600">0</span>
                                      )}
                                    </td>
                                    <td className="px-2 py-3 text-center border-r-2 border-slate-300 dark:border-slate-700">
                                      {secData.cancelados > 0 ? (
                                        <span className="text-rose-600 dark:text-rose-400 font-bold">
                                          {secData.cancelados}
                                        </span>
                                      ) : (
                                        <span className="text-slate-300 dark:text-slate-600">0</span>
                                      )}
                                    </td>
                                  </React.Fragment>
                                );
                              })}
                            </tr>

                            {/* Linhas de Referências Individuais (Modo Detalhado) */}
                            {isDetailed &&
                              details.map((item) => (
                                <tr
                                  key={item.referenceId}
                                  className="hover:bg-slate-50 dark:hover:bg-[#22272E] text-slate-700 dark:text-slate-300 transition-colors text-[11px]"
                                >
                                  <td className="px-4 py-2 sticky left-0 bg-white dark:bg-[#1C2024] border-r border-slate-200 dark:border-slate-800 z-10 font-sans">
                                    <div className="pl-4 flex items-center gap-1.5 truncate max-w-[240px]">
                                      <span className="text-slate-400">↳</span>
                                      <span className="font-bold text-slate-900 dark:text-white">
                                        {item.refCode}
                                      </span>
                                      <span className="text-[10px] text-slate-400 truncate">
                                        {item.descComercial}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-2 py-2 text-center border-r border-slate-200 dark:border-slate-800 text-slate-400">
                                    —
                                  </td>
                                  <td className="px-2 py-2 text-center border-r border-slate-200 dark:border-slate-800">
                                    1
                                  </td>
                                  <td className="px-2 py-2 text-center border-r border-slate-200 dark:border-slate-800 text-blue-500">
                                    {item.isEmDesenvolvimento ? 1 : 0}
                                  </td>
                                  <td className="px-2 py-2 text-center border-r border-slate-200 dark:border-slate-800 text-emerald-500">
                                    {item.isConcluido ? 1 : 0}
                                  </td>
                                  <td className="px-2 py-2 text-center border-r-2 border-slate-400 dark:border-slate-600 text-rose-500">
                                    {item.isCancelado ? 1 : 0}
                                  </td>

                                  {/* Datas Reais por Etapa */}
                                  {orderedSelectedSectors.map((sec) => {
                                    const itemSec = item.sectorData[sec.id];
                                    const hasEntrada = itemSec && itemSec.entradas.length > 0;
                                    const hasSaida = itemSec && itemSec.saidas.length > 0;
                                    const hasCancel = itemSec && itemSec.cancelados.length > 0;

                                    return (
                                      <React.Fragment key={`dt-${item.referenceId}-${sec.id}`}>
                                        <td
                                          className="px-1.5 py-1.5 text-center border-r border-slate-200 dark:border-slate-800 text-[10px]"
                                          title={hasEntrada ? itemSec.entradas.join('\n') : undefined}
                                        >
                                          {hasEntrada ? (
                                            <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                                              {itemSec.entradas[0]}
                                            </span>
                                          ) : (
                                            <span className="text-slate-300 dark:text-slate-600">—</span>
                                          )}
                                        </td>
                                        <td
                                          className="px-1.5 py-1.5 text-center border-r border-slate-200 dark:border-slate-800 text-[10px]"
                                          title={hasSaida ? itemSec.saidas.join('\n') : undefined}
                                        >
                                          {hasSaida ? (
                                            <span className="text-blue-700 dark:text-blue-300 font-medium">
                                              {itemSec.saidas[0]}
                                            </span>
                                          ) : (
                                            <span className="text-slate-300 dark:text-slate-600">—</span>
                                          )}
                                        </td>
                                        <td
                                          className="px-1.5 py-1.5 text-center border-r-2 border-slate-300 dark:border-slate-700 text-[10px]"
                                          title={hasCancel ? itemSec.cancelados.join('\n') : undefined}
                                        >
                                          {hasCancel ? (
                                            <span className="text-rose-700 dark:text-rose-300 font-medium">
                                              {itemSec.cancelados[0]}
                                            </span>
                                          ) : (
                                            <span className="text-slate-300 dark:text-slate-600">—</span>
                                          )}
                                        </td>
                                      </React.Fragment>
                                    );
                                  })}
                                </tr>
                              ))}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ---------------------------------------------------- */}
          {/* ABA 2: ETAPAS / SUBETAPAS                            */}
          {/* ---------------------------------------------------- */}
          {activeTab === 'etapas' && (
            <div className="flex-1 w-full overflow-y-auto subtle-scroll p-6 space-y-6">
              {/* Barra de Ações Rápidas de Etapas */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#171A1E] border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Seleção de Etapas:
                  </span>
                  <span className="text-xs font-mono font-bold text-orange-600 dark:text-orange-400">
                    {orderedSelectedSectors.length} de {sectors.length} selecionadas
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAllSectors}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-[#22272E] hover:bg-slate-50 dark:hover:bg-[#2A3036] text-slate-700 dark:text-[#F5F7FA] font-semibold text-xs border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
                  >
                    Selecionar todas
                  </button>
                  <button
                    type="button"
                    onClick={handleClearSectors}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-[#22272E] hover:bg-slate-50 dark:hover:bg-[#2A3036] text-slate-700 dark:text-[#F5F7FA] font-semibold text-xs border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
                  >
                    Limpar seleção
                  </button>
                </div>
              </div>

              {/* Accordion por Grupo Oficial */}
              <div className="space-y-4">
                {Array.from(sectorsByGroup.entries()).map(([groupName, groupSectors]) => {
                  const isExpanded = !!expandedGroups[groupName];
                  const groupIds = groupSectors.map((s) => s.id);
                  const selectedInGroupCount = groupIds.filter((id) =>
                    selectedSectorIds.includes(id)
                  ).length;
                  const isAllGroupSelected = selectedInGroupCount === groupIds.length;
                  const isSomeGroupSelected =
                    selectedInGroupCount > 0 && selectedInGroupCount < groupIds.length;

                  return (
                    <div
                      key={groupName}
                      className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs"
                    >
                      {/* Accordion Header */}
                      <div className="flex items-center justify-between px-4 py-3 bg-[#F8FAFC] dark:bg-[#171A1E] border-b border-slate-200/80 dark:border-slate-800 select-none">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleGroupAccordion(groupName)}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>

                          {/* Checkbox do Grupo */}
                          <button
                            type="button"
                            onClick={() => handleToggleGroup(groupName)}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                                isAllGroupSelected
                                  ? 'bg-orange-600 border-orange-600 text-white'
                                  : isSomeGroupSelected
                                  ? 'bg-orange-500/20 border-orange-500 text-orange-600'
                                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#22272E]'
                              }`}
                            >
                              {isAllGroupSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              {isSomeGroupSelected && <span className="w-2 h-0.5 bg-orange-600 rounded" />}
                            </div>
                            <span className="font-bold text-xs uppercase tracking-wide text-slate-800 dark:text-white">
                              {groupName}
                            </span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-slate-400">
                            {selectedInGroupCount} de {groupIds.length} etapas
                          </span>
                        </div>
                      </div>

                      {/* Lista de Colunas do Grupo */}
                      {isExpanded && (
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 bg-white dark:bg-[#1C2024]">
                          {groupSectors.map((sector) => {
                            const isChecked = selectedSectorIds.includes(sector.id);

                            return (
                              <button
                                key={sector.id}
                                type="button"
                                onClick={() => handleToggleSector(sector.id)}
                                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer select-none ${
                                  isChecked
                                    ? 'bg-orange-500/5 dark:bg-orange-950/20 border-orange-500/40 text-slate-900 dark:text-white'
                                    : 'bg-white dark:bg-[#20252B] border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                                }`}
                              >
                                <div
                                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                                    isChecked
                                      ? 'bg-orange-600 border-orange-600 text-white'
                                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1C2024]'
                                  }`}
                                >
                                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>

                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: sector.color || '#E87716' }}
                                />

                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold truncate">
                                    {sector.name}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-400">
                                    Ordem {sector.order} • ID: {sector.id}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------------------------------------------------- */}
          {/* ABA 3: COLEÇÕES                                      */}
          {/* ---------------------------------------------------- */}
          {activeTab === 'colecoes' && (
            <div className="flex-1 w-full overflow-y-auto subtle-scroll p-6 space-y-6">
              {/* Barra de Pesquisa e Ações */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#171A1E] border border-slate-200 dark:border-slate-800">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={collectionSearch}
                    onChange={(e) => setCollectionSearch(e.target.value)}
                    placeholder="Pesquisar coleção cadastrada..."
                    className="w-full h-9 pl-9 pr-3 rounded-full soft-ui-inset text-slate-800 dark:text-[#F5F7FA] text-xs font-medium focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAllCollections}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-[#22272E] hover:bg-slate-50 dark:hover:bg-[#2A3036] text-slate-700 dark:text-[#F5F7FA] font-semibold text-xs border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
                  >
                    Selecionar todas
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCollections}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-[#22272E] hover:bg-slate-50 dark:hover:bg-[#2A3036] text-slate-700 dark:text-[#F5F7FA] font-semibold text-xs border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
                  >
                    Limpar seleção
                  </button>
                </div>
              </div>

              {/* Lista de Coleções */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {filteredCollections.map((colName) => {
                  const isChecked = selectedCollections.includes(colName);
                  const itemCount = items.filter((it) => it.colecao === colName).length;

                  return (
                    <button
                      key={colName}
                      type="button"
                      onClick={() => handleToggleCollection(colName)}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer select-none flex items-center justify-between ${
                        isChecked
                          ? 'bg-orange-500/5 dark:bg-orange-950/20 border-orange-500/40 text-slate-900 dark:text-white shadow-xs'
                          : 'bg-white dark:bg-[#20252B] border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                            isChecked
                              ? 'bg-orange-600 border-orange-600 text-white'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1C2024]'
                          }`}
                        >
                          {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <div className="min-w-0">
                          <span className="font-bold text-xs text-slate-900 dark:text-white truncate block">
                            {colName}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {itemCount} {itemCount === 1 ? 'modelo registrado' : 'modelos registrados'}
                          </span>
                        </div>
                      </div>

                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {itemCount} refs
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* 4. FOOTER DO MODAL                                       */}
        {/* ======================================================== */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1C2024] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#7F8A96]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-xs" />
            <span>
              <strong>{selectedCollections.length}</strong> coleções •{' '}
              <strong>{orderedSelectedSectors.length}</strong> etapas •{' '}
              <strong>{totalProcessedModels}</strong> modelos processados
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-full transition-colors apple-press cursor-pointer"
            >
              Fechar
            </button>

            <button
              type="button"
              onClick={handleDownloadExcel}
              disabled={selectedCollections.length === 0 || orderedSelectedSectors.length === 0 || isExporting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full soft-ui-btn-primary font-bold text-xs shadow-md transition-all cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4 text-orange-500 stroke-[2.5]" />
              <span className="text-slate-800 dark:text-[#F5F7FA]">
                {isExporting ? 'Exportando Planilha...' : 'DOWNLOAD EXCEL (.xlsx)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
