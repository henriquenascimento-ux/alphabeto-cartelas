import React, { useRef, useState, useEffect } from 'react';
import { ReferenceItem, SectorConfig, SectorId } from '../types';
import { KanbanCard } from './KanbanCard';
import {
  ChevronRight,
  ChevronLeft,
  ArrowDown,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  Move,
  GripVertical,
  SlidersHorizontal,
  FileSpreadsheet,
  X,
} from 'lucide-react';

interface KanbanBoardProps {
  sectors: SectorConfig[];
  allGlobalSectors?: SectorConfig[];
  items: ReferenceItem[];
  selectedItemId: string | null;
  onSelectItem: (item: ReferenceItem) => void;
  onOpenActions: (item: ReferenceItem, event: React.MouseEvent) => void;
  onOpenFicha: (item: ReferenceItem, action?: 'view' | 'download' | 'print') => void;
  onEditFicha?: (item: ReferenceItem) => void;
  onOpenFichaCompleta?: (item: ReferenceItem, action?: 'view' | 'download' | 'print') => void;
  onOpenComentarios: (item: ReferenceItem) => void;
  onOpenHistorico: (item: ReferenceItem) => void;
  onOpenContratempo?: (item: ReferenceItem) => void;
  onOpenAvatarCustomizer: (stylistName: string) => void;
  onToggleFavorite: (item: ReferenceItem) => void;
  onNextFluxo: (item: ReferenceItem) => void;
  onMoveSector?: (item: ReferenceItem, newSector: SectorId) => void;
  onNewReference: (sectorId?: SectorId) => void;
  onDropCard: (itemId: string, targetSectorId: SectorId, targetIndex?: number, beforeCardId?: string) => void;
  compactMode?: boolean;
  // Dynamic column handlers
  onOpenNewColumnModal: () => void;
  onOpenEditColumnModal: (sector: SectorConfig) => void;
  onOpenDeleteColumnModal: (sector: SectorConfig) => void;
  onMoveColumn: (sectorId: SectorId, direction: 'left' | 'right') => void;
  onReorderColumns?: (sourceId: SectorId, targetId: SectorId) => void;
  onOpenPersonalizarColunas?: () => void;
  onOpenRelatorios?: () => void;
  hiddenColumnsCount?: number;
  selectedColecaoFilter?: string;
  onSelectColecaoFilter?: (col: string) => void;
  totalItemsCount?: number;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  sectors,
  allGlobalSectors,
  items,
  selectedItemId,
  onSelectItem,
  onOpenActions,
  onOpenFicha,
  onEditFicha,
  onOpenFichaCompleta,
  onOpenComentarios,
  onOpenHistorico,
  onOpenContratempo,
  onOpenAvatarCustomizer,
  onToggleFavorite,
  onNextFluxo,
  onMoveSector,
  onNewReference,
  onDropCard,
  compactMode = true,
  onOpenNewColumnModal,
  onOpenEditColumnModal,
  onOpenDeleteColumnModal,
  onMoveColumn,
  onReorderColumns,
  onOpenPersonalizarColunas,
  onOpenRelatorios,
  hiddenColumnsCount = 0,
  selectedColecaoFilter,
  onSelectColecaoFilter,
  totalItemsCount,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Drag and drop states for cards
  const [draggedItem, setDraggedItem] = useState<ReferenceItem | null>(null);
  const [dragOverSectorId, setDragOverSectorId] = useState<SectorId | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);

  // Column management states
  const [activeColumnMenuId, setActiveColumnMenuId] = useState<SectorId | null>(null);
  const [draggedColumnId, setDraggedColumnId] = useState<SectorId | null>(null);
  const [dragOverColumnTargetId, setDragOverColumnTargetId] = useState<SectorId | null>(null);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const mobileMoreMenuRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on edges refs
  const scrollSpeedRef = useRef<number>(0);
  const autoScrollRafRef = useRef<number | null>(null);

  // Scroll to the end if a new sector is added
  const prevSectorsCountRef = useRef(sectors.length);
  useEffect(() => {
    if (sectors.length > prevSectorsCountRef.current) {
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTo({
            left: scrollContainerRef.current.scrollWidth,
            behavior: 'smooth',
          });
        }
      }, 120);
    }
    prevSectorsCountRef.current = sectors.length;
  }, [sectors.length]);

  // Global click to close column menu
  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveColumnMenuId(null);
    };
    if (activeColumnMenuId) {
      window.addEventListener('click', handleGlobalClick);
      return () => window.removeEventListener('click', handleGlobalClick);
    }
  }, [activeColumnMenuId]);

  // Click outside for mobile more menu
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (mobileMoreMenuRef.current && !mobileMoreMenuRef.current.contains(e.target as Node)) {
        setIsMobileMoreOpen(false);
      }
    };
    if (isMobileMoreOpen) {
      document.addEventListener('mousedown', handleOutside);
      return () => document.removeEventListener('mousedown', handleOutside);
    }
  }, [isMobileMoreOpen]);

  const stepAutoScroll = () => {
    if (scrollContainerRef.current && scrollSpeedRef.current !== 0) {
      scrollContainerRef.current.scrollLeft += scrollSpeedRef.current;
      autoScrollRafRef.current = requestAnimationFrame(stepAutoScroll);
    } else {
      autoScrollRafRef.current = null;
    }
  };

  const startAutoScroll = (speed: number) => {
    scrollSpeedRef.current = speed;
    if (!autoScrollRafRef.current) {
      autoScrollRafRef.current = requestAnimationFrame(stepAutoScroll);
    }
  };

  const stopAutoScroll = () => {
    scrollSpeedRef.current = 0;
    if (autoScrollRafRef.current) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopAutoScroll();
    };
  }, []);

  // Manual scroll buttons
  const scrollHorizontally = (distance: number) => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({
        left: distance,
        behavior: 'smooth',
      });
    }
  };

  // Drag handlers for the main horizontal container (handles edge auto-scrolling)
  const handleContainerDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!draggedItem || !scrollContainerRef.current) return;

    const rect = scrollContainerRef.current.getBoundingClientRect();
    const EDGE_ZONE = 120;
    const x = e.clientX;

    if (x < rect.left + EDGE_ZONE) {
      const intensity = Math.max(0.2, (rect.left + EDGE_ZONE - x) / EDGE_ZONE);
      startAutoScroll(-Math.round(intensity * 20));
    } else if (x > rect.right - EDGE_ZONE) {
      const intensity = Math.max(0.2, (x - (rect.right - EDGE_ZONE)) / EDGE_ZONE);
      startAutoScroll(Math.round(intensity * 20));
    } else {
      stopAutoScroll();
    }
  };

  // Card Drag Handlers
  const handleDragStartCard = (item: ReferenceItem, e: React.DragEvent) => {
    setDraggedItem(item);
    e.dataTransfer.setData('text/plain', item.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEndCard = () => {
    setDraggedItem(null);
    setDragOverSectorId(null);
    setDragOverCardId(null);
    stopAutoScroll();
  };

  const handleSectorDragOver = (e: React.DragEvent, sectorId: SectorId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverSectorId !== sectorId) {
      setDragOverSectorId(sectorId);
    }
  };

  const handleSectorDragLeave = (e: React.DragEvent, sectorId: SectorId) => {
    const relatedTarget = e.relatedTarget as Node | null;
    const currentTarget = e.currentTarget as Node;
    if (relatedTarget && currentTarget.contains(relatedTarget)) {
      return;
    }
    if (dragOverSectorId === sectorId) {
      setDragOverSectorId(null);
    }
  };

  const handleDropOnSector = (sectorId: SectorId, targetIndex?: number, beforeCardId?: string) => {
    if (!draggedItem) return;
    if (beforeCardId !== draggedItem.id) onDropCard(draggedItem.id, sectorId, targetIndex, beforeCardId);
    setDraggedItem(null);
    setDragOverSectorId(null);
    setDragOverCardId(null);
    stopAutoScroll();
  };

  // Column Drag Handlers for horizontal column reordering
  const handleColumnDragStart = (e: React.DragEvent, sectorId: SectorId) => {
    e.stopPropagation();
    e.dataTransfer.setData('application/x-alphaflux-column', sectorId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedColumnId(sectorId);
  };

  const handleColumnDragEnd = () => {
    setDraggedColumnId(null);
    setDragOverColumnTargetId(null);
  };

  const handleColumnDragOver = (e: React.DragEvent, targetSectorId: SectorId) => {
    if (draggedColumnId && draggedColumnId !== targetSectorId) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      if (dragOverColumnTargetId !== targetSectorId) {
        setDragOverColumnTargetId(targetSectorId);
      }
    }
  };

  const handleColumnDrop = (e: React.DragEvent, targetSectorId: SectorId) => {
    if (draggedColumnId && draggedColumnId !== targetSectorId) {
      e.preventDefault();
      e.stopPropagation();
      onReorderColumns?.(draggedColumnId, targetSectorId);
      setDraggedColumnId(null);
      setDragOverColumnTargetId(null);
    }
  };

  return (
    <div
      className="relative w-full h-full flex flex-col overflow-hidden bg-[#EEF2F6] dark:bg-[#121518]"
      onDragOver={handleContainerDragOver}
    >
      {/* Edge glow indicators while dragging to indicate auto-scroll readiness */}
      {draggedItem && (
        <>
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-12 bg-gradient-to-r from-orange-500/15 to-transparent z-40 flex items-center justify-start pl-2">
            <div className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-lg animate-pulse">
              <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-orange-500/15 to-transparent z-40 flex items-center justify-end pr-2">
            <div className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-lg animate-pulse">
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
        </>
      )}

      {/* Top Bar do Kanban no Desktop (> 768px): Botão "+ Nova Coluna", "Personalizar colunas", contadores e rolagem em estilo Soft UI */}
      <div className="alpha-desktop-only px-4 py-2 liquid-glass-header border-b border-slate-200/70 dark:border-[#2D3339] items-center justify-between shrink-0 z-10 select-none shadow-[0_2px_10px_rgba(166,178,195,0.12)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)]">
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Botão + Nova Coluna no novo padrão visual limpo e minimalista */}
          <button
            type="button"
            onClick={onOpenNewColumnModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full soft-ui-btn-primary text-xs font-bold transition-all cursor-pointer"
            title="Criar novo setor de produção no Kanban"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3] text-orange-500" />
            <span className="text-slate-800 dark:text-[#F5F7FA]">Nova Coluna</span>
          </button>

          {/* Botão discreto: Personalizar colunas (Visualização Pessoal) */}
          <button
            type="button"
            onClick={onOpenPersonalizarColunas}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              hiddenColumnsCount > 0
                ? 'soft-ui-inset text-amber-800 dark:text-amber-300 ring-1 ring-amber-400/40'
                : 'soft-ui-btn text-slate-700 dark:text-[#F5F7FA]'
            }`}
            title="Personalizar quais colunas você visualiza e a ordem da sua tela"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-orange-500 stroke-[2.2]" />
            <span>Personalizar colunas</span>
            {hiddenColumnsCount > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-200 ml-0.5">
                {hiddenColumnsCount} oculta{hiddenColumnsCount > 1 ? 's' : ''}
              </span>
            )}
          </button>

          {/* Botão de Acesso Rápido a Relatórios */}
          {onOpenRelatorios && (
            <button
              type="button"
              onClick={onOpenRelatorios}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold soft-ui-btn text-slate-700 dark:text-[#F5F7FA] hover:text-orange-600 dark:hover:text-orange-400 transition-all cursor-pointer"
              title="Abrir Central de Relatórios"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-orange-500 stroke-[2.2]" />
              <span>Relatórios</span>
            </button>
          )}

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#B4BDC8]">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shadow-xs" />
            <span className="font-bold text-slate-800 dark:text-[#F5F7FA]">
              {sectors.length} {sectors.length === 1 ? 'Setor visível' : 'Setores visíveis'}
            </span>
            <span className="text-[11px] text-slate-400 dark:text-[#7F8A96] hidden md:inline">
              • Arraste cards para movimentar ou use os atalhos rápidos do card
            </span>
          </div>
        </div>

        {/* Lado Direito: Filtro de Coleção e Controles de Rolagem Horizontal */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Filtro Discreto de Coleção integrado */}
          {onSelectColecaoFilter && (
            <div className="flex items-center gap-1.5">
              <span className="text-[10.5px] font-bold text-slate-400 dark:text-[#7F8A96] uppercase tracking-wider hidden sm:inline">
                Coleção:
              </span>
              <select
                value={selectedColecaoFilter || 'all'}
                onChange={(e) => onSelectColecaoFilter(e.target.value)}
                className="text-xs font-semibold text-slate-700 dark:text-[#F5F7FA] soft-ui-inset rounded-full px-3 py-1 focus:outline-none cursor-pointer"
              >
                <option value="all">Todas ({totalItemsCount ?? items.length})</option>
                <option value="Coleção Verão 27/28">Verão 27/28</option>
                <option value="Coleção Alto Verão 27/28">Alto Verão 27/28</option>
                <option value="Coleção Inverno 27">Inverno 27</option>
              </select>
              {selectedColecaoFilter && selectedColecaoFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => onSelectColecaoFilter('all')}
                  className="p-1 rounded-full text-slate-400 hover:text-rose-500 dark:text-[#7F8A96] dark:hover:text-rose-400 transition-colors"
                  title="Limpar filtro de coleção"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Controles de Rolagem Horizontal Soft UI */}
          <div className="flex items-center gap-1 soft-ui-inset rounded-full p-0.5">
            <button
              type="button"
              onClick={() => scrollHorizontally(-340)}
              className="p-1 soft-ui-btn rounded-full text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-[#F5F7FA] transition-colors cursor-pointer"
              title="Rolar Kanban para esquerda"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2]" />
            </button>
            <span className="text-[10px] font-semibold text-slate-500 dark:text-[#7F8A96] px-1.5">
              Navegar
            </span>
            <button
              type="button"
              onClick={() => scrollHorizontally(340)}
              className="p-1 soft-ui-btn rounded-full text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-[#F5F7FA] transition-colors cursor-pointer"
              title="Rolar Kanban para direita"
            >
              <ChevronRight className="w-4 h-4 stroke-[2]" />
            </button>
          </div>
        </div>
      </div>

      {/* Top Bar do Kanban no Mobile (<= 768px): Formato estrito e compacto [ + Referência ] [ Coleção ] [ ⋯ ] */}
      <div className="alpha-mobile-only px-3 py-2 liquid-glass-header border-b border-slate-200/70 dark:border-[#2D3339] items-center justify-between shrink-0 z-10 select-none gap-2">
        {/* 1. Botão Principal: [ + Referência ] */}
        <button
          type="button"
          onClick={() => onNewReference()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full soft-ui-btn-primary text-xs font-bold transition-all cursor-pointer shrink-0"
          title="Cadastrar nova referência"
        >
          <Plus className="w-3.5 h-3.5 stroke-[3] text-orange-500" />
          <span className="text-slate-800 dark:text-[#F5F7FA]">Referência</span>
        </button>

        {/* 2. Filtro: [ Coleção ] */}
        {onSelectColecaoFilter && (
          <div className="flex-1 max-w-[160px] min-w-0">
            <select
              value={selectedColecaoFilter || 'all'}
              onChange={(e) => onSelectColecaoFilter(e.target.value)}
              className="w-full text-xs font-semibold text-slate-700 dark:text-[#F5F7FA] soft-ui-inset rounded-full px-2.5 py-1.5 focus:outline-none cursor-pointer truncate"
              title="Filtrar por Coleção"
            >
              <option value="all">Coleção: Todas ({totalItemsCount ?? items.length})</option>
              <option value="Coleção Verão 27/28">Verão 27/28</option>
              <option value="Coleção Alto Verão 27/28">Alto Verão</option>
              <option value="Coleção Inverno 27">Inverno 27</option>
            </select>
          </div>
        )}

        {/* 3. Menu Secundário: [ ⋯ ] */}
        <div className="relative shrink-0" ref={mobileMoreMenuRef}>
          <button
            type="button"
            onClick={() => setIsMobileMoreOpen(!isMobileMoreOpen)}
            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
              isMobileMoreOpen ? 'soft-ui-inset text-orange-500' : 'soft-ui-btn text-slate-700 dark:text-[#F5F7FA]'
            }`}
            title="Mais opções do Kanban"
            aria-label="Mais opções"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMobileMoreOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-56 rounded-2xl soft-ui-popover z-50 p-1.5 text-xs shadow-2xl animate-in fade-in zoom-in-95 duration-100 space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 dark:text-[#7F8A96] uppercase tracking-wider">
                Gerenciar Kanban
              </div>

              {/* Ação 1: Nova Coluna */}
              <button
                type="button"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  onOpenNewColumnModal();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 dark:text-[#F5F7FA] hover:bg-slate-100 dark:hover:bg-[#2A3036] font-medium transition-colors cursor-pointer text-left"
              >
                <Plus className="w-3.5 h-3.5 text-orange-500 stroke-[2.5]" />
                <span>Nova Coluna</span>
              </button>

              {/* Ação 2: Personalizar colunas */}
              <button
                type="button"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  onOpenPersonalizarColunas?.();
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-slate-700 dark:text-[#F5F7FA] hover:bg-slate-100 dark:hover:bg-[#2A3036] font-medium transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-orange-500 stroke-[2.2]" />
                  <span>Personalizar colunas</span>
                </div>
                {hiddenColumnsCount && hiddenColumnsCount > 0 ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200">
                    {hiddenColumnsCount} oculta{hiddenColumnsCount > 1 ? 's' : ''}
                  </span>
                ) : null}
              </button>

              {/* Ação: Relatórios */}
              {onOpenRelatorios && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMoreOpen(false);
                    onOpenRelatorios();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/20 font-medium transition-colors cursor-pointer text-left"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-orange-500 stroke-[2.2]" />
                  <span>Relatórios</span>
                </button>
              )}

              <div className="my-1 border-t border-slate-100 dark:border-[#2D3339]" />

              {/* Ação 3: Navegação rápida de colunas */}
              <div className="px-2 py-1 flex items-center justify-between gap-1">
                <span className="text-[10px] text-slate-500 dark:text-[#7F8A96]">Rolar colunas:</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => scrollHorizontally(-300)}
                    className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#2A3036] text-slate-600 dark:text-[#B4BDC8] text-[11px] font-semibold flex items-center gap-0.5"
                    title="Coluna anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 stroke-[2.2]" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollHorizontally(300)}
                    className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#2A3036] text-slate-600 dark:text-[#B4BDC8] text-[11px] font-semibold flex items-center gap-0.5"
                    title="Próxima coluna"
                  >
                    <span>Próxima</span>
                    <ChevronRight className="w-3.5 h-3.5 stroke-[2.2]" />
                  </button>
                </div>
              </div>

              <div className="my-1 border-t border-slate-100 dark:border-[#2D3339]" />

              {/* Ação 4: Informações de setores */}
              <div className="px-2.5 py-1 text-[10.5px] text-slate-500 dark:text-[#7F8A96] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-orange-500" />
                <span>{sectors.length} {sectors.length === 1 ? 'Setor ativo' : 'Setores ativos'}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pipeline Horizontal de Setores (snap no mobile, 160px fixo no desktop) */}
      <div
        ref={scrollContainerRef}
        onDragOver={handleContainerDragOver}
        className="flex-1 overflow-x-auto overflow-y-hidden p-3 md:p-4 flex gap-3 select-none bg-[#EEF2F6] dark:bg-[#121518] snap-x snap-mandatory md:snap-none subtle-scroll"
        style={{ scrollBehavior: 'smooth' }}
      >
        {sectors.map((sector, idx) => {
          const sectorItems = items.filter((it) => it.currentSector === sector.id);
          const isTargetColumn = dragOverSectorId === sector.id && draggedItem !== null;
          const isColumnDropTarget = dragOverColumnTargetId === sector.id && draggedColumnId !== null;
          const isColumnBeingDragged = draggedColumnId === sector.id;

          return (
            <div
              key={sector.id}
              onDragOver={(e) => {
                if (draggedColumnId) {
                  handleColumnDragOver(e, sector.id);
                } else {
                  handleSectorDragOver(e, sector.id);
                }
              }}
              onDragLeave={(e) => {
                if (!draggedColumnId) {
                  handleSectorDragLeave(e, sector.id);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedColumnId) {
                  handleColumnDrop(e, sector.id);
                } else {
                  handleDropOnSector(sector.id, sectorItems.length);
                }
              }}
              className={`
                w-[84vw] max-w-[320px] min-w-[260px] snap-center shrink-0 md:w-[160px] md:min-w-[160px] md:max-w-[160px] md:snap-align-none flex flex-col rounded-2xl transition-all duration-200 relative
                ${isColumnBeingDragged ? 'opacity-40 scale-95' : ''}
                ${
                  isColumnDropTarget
                    ? 'ring-2 ring-orange-500 shadow-md border-orange-400 bg-orange-50/40 dark:bg-orange-950/20'
                    : isTargetColumn
                    ? 'bg-orange-50/80 dark:bg-orange-950/30 border-2 border-orange-400 ring-4 ring-orange-500/10 shadow-md scale-[1.01]'
                    : 'soft-ui-column'
                }
              `}
            >
              {/* Detalhe discreto da coluna no topo */}
              <div
                className="h-[2px] w-full shrink-0 rounded-t-2xl"
                style={{
                  backgroundColor: sector.color,
                  opacity: 0.9,
                }}
              />

              {/* Column Header: exactly 160px wide, minimal, discreet color dot, draggable handle, and menu ••• */}
              <div
                className={`px-2 py-2 border-b flex items-center justify-between gap-1 transition-colors rounded-t-2xl ${
                  isTargetColumn
                    ? 'bg-orange-100/70 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800'
                    : 'border-slate-200/50 dark:border-[#2D3339]'
                }`}
              >
                <div
                  className="flex items-center gap-1.5 min-w-0 flex-1 cursor-grab active:cursor-grabbing group/colheader"
                  draggable
                  onDragStart={(e) => handleColumnDragStart(e, sector.id)}
                  onDragEnd={handleColumnDragEnd}
                  title="Arraste para reposicionar esta coluna no Kanban"
                >
                  <GripVertical className="w-3 h-3 text-slate-300 dark:text-[#7F8A96] group-hover/colheader:text-slate-500 dark:group-hover/colheader:text-[#B4BDC8] transition-colors shrink-0 -ml-0.5" />
                  <span
                    className="w-2 h-2 rounded-full shrink-0 shadow-2xs"
                    style={{ backgroundColor: sector.color }}
                  />
                  <h3
                    className="text-[10.5px] font-bold text-slate-800 dark:text-[#F5F7FA] truncate uppercase tracking-tight"
                    title={`${sector.order}. ${sector.name}`}
                  >
                    {sector.name}
                  </h3>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isTargetColumn ? (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-orange-600 text-white animate-pulse">
                      SOLTAR
                    </span>
                  ) : (
                    <span
                      className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-full ${
                        sectorItems.length > 0
                          ? 'soft-ui-inset text-slate-700 dark:text-[#B4BDC8] font-bold'
                          : 'text-slate-400 dark:text-[#7F8A96]'
                      }`}
                    >
                      {sectorItems.length}
                    </span>
                  )}

                  {/* Menu ••• da coluna */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveColumnMenuId(activeColumnMenuId === sector.id ? null : sector.id);
                      }}
                      className="w-5 h-5 rounded-md flex items-center justify-center text-slate-400 dark:text-[#7F8A96] hover:text-slate-700 dark:hover:text-[#F5F7FA] hover:bg-slate-200/50 dark:hover:bg-[#23282D] transition-colors cursor-pointer"
                      title="Opções da coluna (editar, mover, excluir)"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>

                    {/* Dropdown Menu ••• com Soft UI Popover */}
                    {activeColumnMenuId === sector.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl soft-ui-popover z-50 p-1.5 text-xs animate-in fade-in zoom-in-95 duration-100 space-y-0.5 text-slate-700 dark:text-[#F5F7FA]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveColumnMenuId(null);
                            onOpenEditColumnModal(sector);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-[#F5F7FA] hover:bg-slate-100/80 dark:hover:bg-[#2A3036] text-left font-medium transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-slate-500 dark:text-[#B4BDC8]" />
                          <span>Editar coluna</span>
                        </button>

                        <div className="my-1 border-t border-slate-100 dark:border-[#2D3339]" />

                        <div className="px-2.5 py-1 text-[9.5px] font-bold text-slate-400 dark:text-[#7F8A96] uppercase tracking-wider flex items-center gap-1">
                          <Move className="w-3 h-3 text-slate-400 dark:text-[#7F8A96]" />
                          <span>Mover coluna</span>
                        </div>

                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            setActiveColumnMenuId(null);
                            onMoveColumn(sector.id, 'left');
                          }}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-[#F5F7FA] transition-colors text-left font-medium ${
                            idx === 0
                              ? 'opacity-35 cursor-not-allowed'
                              : 'hover:bg-slate-100/80 dark:hover:bg-[#2A3036] cursor-pointer'
                          }`}
                        >
                          <ChevronLeft className="w-3.5 h-3.5 text-slate-500 dark:text-[#B4BDC8]" />
                          <span>Para a esquerda</span>
                        </button>

                        <button
                          type="button"
                          disabled={idx === sectors.length - 1}
                          onClick={() => {
                            setActiveColumnMenuId(null);
                            onMoveColumn(sector.id, 'right');
                          }}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-[#F5F7FA] transition-colors text-left font-medium ${
                            idx === sectors.length - 1
                              ? 'opacity-35 cursor-not-allowed'
                              : 'hover:bg-slate-100/80 dark:hover:bg-[#2A3036] cursor-pointer'
                          }`}
                        >
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500 dark:text-[#B4BDC8]" />
                          <span>Para a direita</span>
                        </button>

                        <div className="my-1 border-t border-slate-100 dark:border-[#2D3339]" />

                        <button
                          type="button"
                          onClick={() => {
                            setActiveColumnMenuId(null);
                            onOpenDeleteColumnModal(sector);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-left font-medium transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                          <span>Excluir coluna</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Sub-label description */}
              <div className="px-2.5 py-1 text-[8.5px] text-slate-400 dark:text-[#7F8A96] border-b border-slate-100 dark:border-[#2D3339] truncate font-normal">
                {isTargetColumn ? (
                  <span className="text-orange-600 dark:text-orange-400 font-semibold">
                    Área de Destino Selecionada
                  </span>
                ) : (
                  sector.description
                )}
              </div>

              {/* Card List in this Sector */}
              <div className="flex-1 overflow-y-auto p-2 flex flex-col items-center gap-2.5">
                {sectorItems.map((item, cardIdx) => {
                  const isBeingDragged = draggedItem?.id === item.id;
                  const isDropTargetCard =
                    isTargetColumn &&
                    dragOverCardId === item.id &&
                    draggedItem?.id !== item.id;

                  return (
                    <div
                      key={item.id}
                      className="relative group/card-wrapper w-full flex flex-col items-center"
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverCardId(item.id);
                        setDragOverSectorId(sector.id);
                      }}
                      onDragLeave={(e) => {
                        e.stopPropagation();
                        if (dragOverCardId === item.id) {
                          setDragOverCardId(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleDropOnSector(sector.id, cardIdx, item.id);
                      }}
                    >
                      {/* Insertion indicator before card */}
                      {isDropTargetCard && (
                        <div className="w-[115px] h-1.5 bg-orange-500 rounded-full mb-1 animate-pulse shadow-xs" />
                      )}

                      <KanbanCard
                        item={item}
                        isSelected={selectedItemId === item.id}
                        isDragging={isBeingDragged}
                        onSelect={onSelectItem}
                        onOpenActions={onOpenActions}
                        onOpenFicha={onOpenFicha}
                        onEditFicha={onEditFicha}
                        onOpenFichaCompleta={onOpenFichaCompleta}
                        onOpenComentarios={onOpenComentarios}
                        onOpenHistorico={onOpenHistorico}
                        onOpenContratempo={onOpenContratempo}
                        onOpenAvatarCustomizer={onOpenAvatarCustomizer}
                        onToggleFavorite={onToggleFavorite}
                        onNextStep={onNextFluxo}
                        compactMode={compactMode}
                        sectors={allGlobalSectors || sectors}
                        allItems={items}
                        onMoveSector={onMoveSector || ((it, s) => onDropCard(it.id, s))}
                        onDragStart={handleDragStartCard}
                        onDragEnd={handleDragEndCard}
                      />
                    </div>
                  );
                })}

                {/* Drop placeholder when dragging over this column */}
                {isTargetColumn && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleDropOnSector(sector.id, sectorItems.length);
                    }}
                    className="w-[115px] min-h-[56px] rounded-xl border-2 border-dashed border-orange-400 dark:border-orange-500/80 bg-orange-50 dark:bg-orange-950/30 flex flex-col items-center justify-center gap-0.5 text-orange-600 dark:text-orange-400 p-1 text-center animate-pulse cursor-pointer shadow-2xs my-1"
                  >
                    <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
                    <span className="text-[8.5px] font-bold uppercase tracking-tight">
                      Soltar Aqui
                    </span>
                    <span className="text-[7.5px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[105px]">
                      {draggedItem.ref}
                    </span>
                  </div>
                )}

                {/* Empty State when no items in column */}
                {sectorItems.length === 0 && !isTargetColumn && (
                  <div className="w-full flex-1 flex flex-col items-center justify-center p-3 text-center opacity-60 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl min-h-[140px]">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                      Sem peças
                    </span>
                    <button
                      type="button"
                      onClick={() => onNewReference(sector.id)}
                      className="mt-2 text-[9px] text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 font-semibold cursor-pointer transition-colors"
                    >
                      + Adicionar
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
