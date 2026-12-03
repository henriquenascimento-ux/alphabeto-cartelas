import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  FilePlus,
  FolderKanban,
  Edit2,
  Trash2,
  Copy,
  Download,
  Upload,
  Calendar,
  Layers,
  Sparkles,
  Plus,
  ChevronDown,
  ChevronRight,
  Filter,
  CheckCircle2,
  Palette as PaletteIcon,
  Tag,
  LayoutGrid,
  Grid,
  List,
  FileText,
  Image as ImageIcon,
  GripVertical,
} from 'lucide-react';
import { FichaState, FichaColor } from '../types';
import { exportFichaPdf, downloadBlob, generateFichaFilename } from '../utils/exportUtils';
import { getFichaReferenceId, groupFichasByReference } from '../utils/fichaGroups';
import type { FichaSaveFeedback } from '../utils/fichaSave';

interface Props {
  fichas: FichaState[];
  onOpenFicha: (ficha: FichaState) => void;
  onDuplicateFicha: (ficha: FichaState, keepRef?: boolean) => void | Promise<void>;
  onDeleteFicha: (id: string) => void | Promise<void>;
  onReorderFichas: (fichas: FichaState[]) => Promise<void>;
  onNewFicha: () => void;
  onAddFichaToRef?: (refCode: string, type: 'silk' | 'sublimation') => void | Promise<void>;
  activePrinterName: string;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onSaveFicha?: (ficha: FichaState) => Promise<FichaSaveFeedback | void>;
  folderPanel?: React.ReactNode;
  industrialLibrary?: React.ReactNode;
  onImportIllustratorFicha?: (file: File) => Promise<void>;
}

interface ReferenceGroup {
  refCode: string;
  cleanCode: string;
  fichas: FichaState[];
  silkFichas: FichaState[];
  sublimationFichas: FichaState[];
  designer: string;
  fabric: string;
  jobLine?: string;
  placement?: string;
  allColors: FichaColor[];
  previewImage?: string | null;
  updatedAt?: string;
}

const matchesFichaSearch = (ficha: FichaState, query: string) => {
  const fields = [
    ficha.code, ficha.type, ficha.process, ficha.jobLine, ficha.fabric,
    ficha.designer, ficha.patternMaker, ficha.placement, ficha.price,
    ficha.combination, ficha.background, ficha.observations, ficha.grade,
    ficha.machine, ficha.point, ficha.angle, ficha.lines, ficha.supplier,
    ficha.production,
  ];
  return fields.some(value => value?.toLowerCase().includes(query)) ||
    (ficha.colors || []).some(color => [
      color.name, color.reference, color.hex, color.complement,
      color.pantone, color.paletteTitle, color.query, color.tela?.toString(),
    ].some(value => value?.toLowerCase().includes(query)));
};

export const FichaLibraryView: React.FC<Props> = ({
  fichas,
  onOpenFicha,
  onDuplicateFicha,
  onDeleteFicha,
  onReorderFichas,
  onNewFicha,
  onAddFichaToRef,
  activePrinterName,
  onShowToast,
  onSaveFicha,
  folderPanel,
  industrialLibrary,
  onImportIllustratorFicha,
}) => {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [filterProcess, setFilterProcess] = useState<'all' | 'silk' | 'sublimation' | 'mixed'>('all');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [groupFilterTab, setGroupFilterTab] = useState<Record<string, 'all' | 'silk' | 'sublimation'>>({});
  const [downloadingGroupRef, setDownloadingGroupRef] = useState<string | null>(null);
  const [itemViewMode, setItemViewMode] = useState<'miniatures' | 'folders' | 'list'>('miniatures');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [draggedFichaId, setDraggedFichaId] = useState<string | null>(null);
  const [dragOverFichaId, setDragOverFichaId] = useState<string | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const reorderInProgress = useRef(false);
  const [pendingActionIds, setPendingActionIds] = useState<Set<string>>(new Set());
  const pendingActions = useRef(new Set<string>());

  const runLibraryAction = async (
    key: string,
    action: () => void | Promise<void>,
    failureMessage: string,
    onSuccess?: () => void,
  ) => {
    if (pendingActions.current.has(key)) return;
    pendingActions.current.add(key);
    setPendingActionIds(new Set(pendingActions.current));
    try {
      await action();
      onSuccess?.();
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : failureMessage, 'error');
    } finally {
      pendingActions.current.delete(key);
      setPendingActionIds(new Set(pendingActions.current));
    }
  };

  const handleDuplicate = (ficha: FichaState) => runLibraryAction(
    `ficha:${ficha.id}`,
    () => onDuplicateFicha(ficha, true),
    'Não foi possível duplicar a ficha.',
  );

  const handleDelete = (ficha: FichaState) => runLibraryAction(
    `ficha:${ficha.id}`,
    () => onDeleteFicha(ficha.id),
    'Não foi possível excluir a ficha.',
    () => setDeleteConfirmId(current => current === ficha.id ? null : current),
  );

  const handleAddToReference = (referenceId: string, type: 'silk' | 'sublimation') => runLibraryAction(
    `reference:${referenceId}`,
    () => onAddFichaToRef ? onAddFichaToRef(referenceId, type) : onNewFicha(),
    'Não foi possível adicionar a ficha à referência.',
  );

  const handleDropFicha = async (targetId: string) => {
    const sourceId = draggedFichaId;
    setDraggedFichaId(null);
    setDragOverFichaId(null);
    if (!sourceId || sourceId === targetId || reorderInProgress.current) return;

    const source = fichas.find(ficha => ficha.id === sourceId);
    const target = fichas.find(ficha => ficha.id === targetId);
    if (!source || !target) return;

    const groups = groupFichasByReference(fichas);
    const sourceIndex = groups.findIndex(group => group.id === getFichaReferenceId(source));
    const targetIndex = groups.findIndex(group => group.id === getFichaReferenceId(target));
    if (sourceIndex < 0 || targetIndex < 0) return;
    if (sourceIndex === targetIndex) return;

    const next = [...groups];
    const [moved] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moved);
    reorderInProgress.current = true;
    setIsReordering(true);
    try {
      await onReorderFichas(next.flatMap(group => group.fichas));
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'Não foi possível salvar a ordem das referências.', 'error');
    } finally {
      reorderInProgress.current = false;
      setIsReordering(false);
    }
  };

  const toggleGroup = (cleanCode: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [cleanCode]: !prev[cleanCode],
    }));
  };

  const expandAllGroups = () => {
    const next: Record<string, boolean> = {};
    referenceGroups.forEach(g => {
      next[g.cleanCode] = true;
    });
    setExpandedGroups(next);
  };

  const collapseAllGroups = () => {
    setExpandedGroups({});
  };

  // Share reference identity and sheet order with the editor.
  const referenceGroups = useMemo<ReferenceGroup[]>(() => {
    return groupFichasByReference(fichas).map(group => {
      const sorted = group.fichas;
      const silkFichas = sorted.filter(f => f.type !== 'sublimation');
      const sublimationFichas = sorted.filter(f => f.type === 'sublimation');

      // Collect all unique colors in this reference group
      const colorMap = new Map<string, FichaColor>();
      sorted.forEach(f => {
        (f.colors || []).forEach(c => {
          const cKey = `${c.reference || ''}-${c.name || ''}-${c.hex || ''}`;
          if (!colorMap.has(cKey)) {
            colorMap.set(cKey, c);
          }
        });
      });

      // Find first available preview image
      const firstImg =
        sorted.find(f => f.imageData)?.imageData ||
        sorted.find(f => f.sublimationGallery && f.sublimationGallery.length > 0)?.sublimationGallery?.[0] ||
        null;

      const first = sorted[0];
      const updatedAt = sorted.reduce((latest, ficha) =>
        (ficha.updatedAt || '') > latest ? ficha.updatedAt! : latest, '');

      return {
        refCode: group.code || 'Sem Referência',
        cleanCode: group.id,
        fichas: sorted,
        silkFichas,
        sublimationFichas,
        designer: first?.designer || '—',
        fabric: first?.fabric || '—',
        jobLine: first?.jobLine,
        placement: first?.placement,
        allColors: Array.from(colorMap.values()),
        previewImage: firstImg,
        updatedAt: updatedAt || undefined,
      };
    });
  }, [fichas]);

  // Statistics
  const stats = useMemo(() => {
    let silkCount = 0;
    let subCount = 0;
    let mixedGroups = 0;
    let silkGroups = 0;
    let subGroups = 0;

    referenceGroups.forEach(g => {
      const hasSilk = g.silkFichas.length > 0;
      const hasSub = g.sublimationFichas.length > 0;
      if (hasSilk) {
        silkGroups++;
        silkCount += g.silkFichas.length;
      }
      if (hasSub) {
        subGroups++;
        subCount += g.sublimationFichas.length;
      }
      if (hasSilk && hasSub) {
        mixedGroups++;
      }
    });

    return {
      totalGroups: referenceGroups.length,
      totalFichas: fichas.length,
      silkCount,
      subCount,
      silkGroups,
      subGroups,
      mixedGroups,
    };
  }, [referenceGroups, fichas]);

  // Filter groups
  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();

    return referenceGroups.filter(g => {
      if (filterProcess === 'silk' && g.silkFichas.length === 0) return false;
      if (filterProcess === 'sublimation' && g.sublimationFichas.length === 0) return false;
      if (filterProcess === 'mixed' && (g.silkFichas.length === 0 || g.sublimationFichas.length === 0)) return false;

      if (!q) return true;

      return (
        g.refCode.toLowerCase().includes(q) ||
        g.fichas.some(ficha => matchesFichaSearch(ficha, q))
      );
    });
  }, [referenceGroups, search, filterProcess]);

  // Keep the list view at sheet level while sharing the reference filters.
  const allFilteredFichas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filteredGroups.flatMap(group => group.fichas)
      .filter(f => {
        if (filterProcess === 'silk' && f.type === 'sublimation') return false;
        if (filterProcess === 'sublimation' && f.type !== 'sublimation') return false;
        if (!q) return true;
        return matchesFichaSearch(f, q);
      });
  }, [filteredGroups, search, filterProcess]);

  const handleQuickDownloadPdf = async (ficha: FichaState) => {
    try {
      const blob = await exportFichaPdf(ficha, activePrinterName);
      downloadBlob(blob, generateFichaFilename(ficha, 'pdf'));
      onShowToast(`PDF da Ref ${ficha.code || 'ficha'} exportado!`);
    } catch {
      onShowToast('Falha ao exportar PDF.', 'error');
    }
  };

  const handleDownloadAllGroupPdfs = async (group: ReferenceGroup) => {
    if (group.fichas.length === 0) return;
    setDownloadingGroupRef(group.cleanCode);
    try {
      for (let i = 0; i < group.fichas.length; i++) {
        const ficha = group.fichas[i];
        const blob = await exportFichaPdf(ficha, activePrinterName);
        const baseName = generateFichaFilename(ficha, 'pdf');
        const name = baseName.replace(/\.pdf$/i, `_${String(i + 1).padStart(2, '0')}.pdf`);
        downloadBlob(blob, name);
        // Small delay between downloads so the browser handles each cleanly
        await new Promise(r => setTimeout(r, 400));
      }
      onShowToast(`Todas as ${group.fichas.length} fichas da Ref ${group.refCode} foram exportadas em PDF!`);
    } catch {
      onShowToast('Erro ao exportar fichas da referência.', 'error');
    } finally {
      setDownloadingGroupRef(null);
    }
  };

  return (
    <div className="page-shell space-y-6 animate-in fade-in duration-200">
      {/* Top Header */}
      <header className="page-heading">
        <div>
          <div className="page-heading-title-row">
            <h1 className="text-2xl font-black text-zinc-900 dark:text-zinc-100">
              Biblioteca de Fichas
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-400/50">
              {stats.totalGroups} {stats.totalGroups === 1 ? 'Referência' : 'Referências'}
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Cada referência reúne o seu grupo completo de fichas — integrando combinações de <strong>Silk</strong> e <strong>Sublimação</strong> em um só lugar.
          </p>
        </div>

        <div className="page-heading-actions">
        {onImportIllustratorFicha && <>
          <input ref={importInputRef} type="file" accept=".json,.alphaficha.json,application/json" className="hidden" aria-label="Arquivo de ficha do Illustrator" onChange={async event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            const importFicha = onImportIllustratorFicha;
            if (file && importFicha) await runLibraryAction('illustrator-import', () => importFicha(file), 'Não foi possível importar a ficha do Illustrator.');
          }} />
          <button type="button" disabled={pendingActionIds.has('illustrator-import')} onClick={() => importInputRef.current?.click()} className="px-4 py-2.5 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-400 text-zinc-900 dark:text-zinc-200 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-wait">
            <Upload className="w-4 h-4" /> Importar ficha do Illustrator
          </button>
        </>}
        <button
          type="button"
          id="new-ficha-library-btn"
          onClick={onNewFicha}
          className="px-4 py-2.5 bg-black hover:bg-black text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition self-start sm:self-auto cursor-pointer shrink-0"
        >
          <FilePlus className="w-4 h-4" />
          <span>Criar referência</span>
        </button>
        </div>
      </header>

      {folderPanel}
      {industrialLibrary}

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3.5 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
        <div className="relative flex-1 max-w-lg">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            id="library-search-input"
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Buscar referências"
            placeholder="Buscar por referência (Ex: 50.123), desenhista, tecido ou cor..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-zinc-700 text-zinc-900 dark:text-zinc-100"
          />
        </div>

        {/* Process Filter Pills & View Mode */}
        <div className="flex items-center justify-between lg:justify-end gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl flex-wrap">
            <button
              type="button"
              onClick={() => setFilterProcess('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                filterProcess === 'all'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`} aria-pressed={(filterProcess === 'all')}
            >
              <span>Todas as Refs</span>
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300">
                {referenceGroups.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilterProcess('silk')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                filterProcess === 'silk'
                  ? 'bg-black text-white shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`} aria-pressed={(filterProcess === 'silk')}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Silk</span>
              <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-full ${
                filterProcess === 'silk' ? 'bg-black text-white' : 'bg-zinc-100 dark:bg-black text-zinc-900 dark:text-zinc-200'
              }`}>
                {stats.silkGroups}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilterProcess('sublimation')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                filterProcess === 'sublimation'
                  ? 'bg-black text-white shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`} aria-pressed={(filterProcess === 'sublimation')}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sublimação</span>
              <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-full ${
                filterProcess === 'sublimation' ? 'bg-black text-white' : 'bg-zinc-100 dark:bg-black text-zinc-900 dark:text-zinc-200'
              }`}>
                {stats.subGroups}
              </span>
            </button>

            {stats.mixedGroups > 0 && (
              <button
                type="button"
                onClick={() => setFilterProcess('mixed')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  filterProcess === 'mixed'
                    ? 'bg-gradient-to-r from-black to-black text-white shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <span>Mistas (Silk + Sub)</span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200">
                  {stats.mixedGroups}
                </span>
              </button>
            )}
          </div>

          {/* Expand / Collapse All Groups (only in folders mode) */}
          {itemViewMode === 'folders' && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={expandAllGroups}
                className="px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white text-xs font-bold transition cursor-pointer flex items-center gap-1 shadow-2xs"
                title="Expandir todos os grupos de fichas"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Expandir Todos</span>
              </button>
              <button
                type="button"
                onClick={collapseAllGroups}
                className="px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white text-xs font-bold transition cursor-pointer flex items-center gap-1 shadow-2xs"
                title="Minimizar todos os grupos de fichas"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Minimizar Todos</span>
              </button>
            </div>
          )}

          {/* View Mode Toggle: Miniaturas vs Pastas vs Lista */}
          <div className="flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setItemViewMode('miniatures')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                itemViewMode === 'miniatures'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
              title="Grade compacta de miniaturas verticais (Estilo biblioteca de arquivos)" aria-pressed={(itemViewMode === 'miniatures')}
            >
              <Grid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Miniaturas</span>
            </button>

            <button
              type="button"
              onClick={() => setItemViewMode('folders')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                itemViewMode === 'folders'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
              title="Visualização agrupada em pastas por referência" aria-pressed={(itemViewMode === 'folders')}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pastas</span>
            </button>

            <button
              type="button"
              onClick={() => setItemViewMode('list')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                itemViewMode === 'list'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
              title="Visualização em lista compacta" aria-pressed={(itemViewMode === 'list')}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lista</span>
            </button>
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: Compact Thumbnails Grid (Arquivo Visual Profissional) */}
      {itemViewMode === 'miniatures' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-5 shadow-xs">
          {/* Header Info */}
          <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-zinc-100 dark:border-zinc-800/80">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                {filteredGroups.length} {filteredGroups.length === 1 ? 'referência' : 'referências'}
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <span className="text-[11px] text-zinc-400">
                Uma miniatura por referência
              </span>
            </div>
            <span className="text-[11px] text-zinc-400 hidden sm:inline">
              Clique em uma miniatura para abrir suas fichas no editor
            </span>
          </div>

          {filteredGroups.length === 0 ? (
            <div className="text-center py-16">
              <Layers className="w-12 h-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                Nenhuma referência encontrada
              </h3>
              <p className="text-xs text-zinc-400">
                Tente ajustar os termos de busca ou o filtro de processo.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12 gap-2 sm:gap-2.5">
              {filteredGroups.map(group => {
                const ficha = group.fichas[0];
                const isSub = ficha.type === 'sublimation';
                const isMixed = group.silkFichas.length > 0 && group.sublimationFichas.length > 0;
                const fichaNumber = referenceGroups.findIndex(item => item.cleanCode === group.cleanCode) + 1;
                return (
                  <button
                    type="button"
                    key={group.cleanCode}
                    aria-label={`Abrir referência ${group.refCode}`}
                    disabled={isReordering}
                    draggable={!isReordering}
                    onDragStart={event => {
                      setDraggedFichaId(ficha.id);
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', ficha.id);
                    }}
                    onDragEnd={() => {
                      setDraggedFichaId(null);
                      setDragOverFichaId(null);
                    }}
                    onDragOver={event => {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDragOverFichaId(ficha.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverFichaId === ficha.id) setDragOverFichaId(null);
                    }}
                    onDrop={event => {
                      event.preventDefault();
                      void handleDropFicha(ficha.id);
                    }}
                    onClick={() => onOpenFicha(ficha)}
                    className={`group flex flex-col items-center cursor-grab active:cursor-grabbing select-none rounded-xl p-0.5 transition ${
                      dragOverFichaId === ficha.id && draggedFichaId !== ficha.id
                        ? 'ring-2 ring-zinc-700 ring-offset-2 dark:ring-offset-zinc-950'
                        : ''
                    } ${draggedFichaId === ficha.id ? 'opacity-50' : ''} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-700 disabled:cursor-wait`}
                    title={`Ref: ${group.refCode}\n${group.fichas.length} ${group.fichas.length === 1 ? 'ficha' : 'fichas'}\nProcesso: ${isMixed ? 'Silk + Sublimação' : isSub ? 'Sublimação' : 'Silk'}\nArraste para mudar a ordem ou clique para abrir esta referência`}
                  >
                    {/* Miniatura Vertical do Documento (Proporção e Aparência de Documento Técnico) */}
                    <div className="w-full aspect-[1/1.38] rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200/90 dark:border-zinc-700/80 shadow-2xs relative overflow-hidden flex flex-col p-1.5 transition-all duration-150 group-hover:border-zinc-700 group-hover:ring-2 group-hover:ring-zinc-700/40 dark:group-hover:ring-zinc-400/50 group-hover:shadow-md group-hover:-translate-y-0.5">
                      <span className="absolute left-1 top-1 z-10 inline-flex items-center gap-0.5 rounded-md bg-zinc-950/85 px-1 py-0.5 text-[7px] font-black text-white shadow-xs">
                        <GripVertical className="h-2 w-2" />
                        #{String(fichaNumber).padStart(2, '0')}
                      </span>
                      {/* Micro Header da Ficha (simulando o topo do documento) */}
                      <div className="flex items-center justify-between pb-1 border-b border-zinc-100 dark:border-zinc-700/60 mb-1 shrink-0">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isMixed ? 'bg-gradient-to-r from-black to-black' : isSub ? 'bg-black' : 'bg-black'}`} />
                          <span className="text-[7.5px] font-black tracking-tight text-zinc-500 dark:text-zinc-400 uppercase truncate">
                            {isMixed ? 'SILK + SUB' : isSub ? 'SUB' : 'SILK'}
                          </span>
                        </div>
                        {ficha.colors && ficha.colors.length > 0 && (
                          <span className="text-[7px] font-bold text-zinc-400 shrink-0">
                            {ficha.colors.length}c
                          </span>
                        )}
                      </div>

                      {/* Área da Estampa / Prévia Real do Documento (se não houver arte, exibe apenas os campos técnicos) */}
                      <div className="flex-1 min-h-0 bg-zinc-50/90 dark:bg-zinc-900/70 rounded border border-zinc-100 dark:border-zinc-800/80 flex flex-col p-1 overflow-hidden relative">
                        {group.previewImage ? (
                          <div className="w-full h-full flex items-center justify-center overflow-hidden">
                            <img
                              src={group.previewImage}
                              alt={`Arte da referência ${group.refCode}`}
                              className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                              loading="lazy"
                            />
                          </div>
                        ) : (
                          /* Sem imagem: exibe somente os campos técnicos reais da ficha */
                          <div className="w-full h-full flex flex-col justify-between overflow-hidden text-left select-none">
                            {/* Localização da estampa */}
                            {ficha.placement ? (
                              <div className="bg-white/90 dark:bg-zinc-800/90 rounded px-1 py-0.5 border border-zinc-200/60 dark:border-zinc-700/60 shrink-0">
                                <span className="text-[5.5px] font-bold text-zinc-400 uppercase tracking-tight block">
                                  Local
                                </span>
                                <span className="text-[7px] font-extrabold text-zinc-700 dark:text-zinc-200 truncate block leading-tight">
                                  {ficha.placement}
                                </span>
                              </div>
                            ) : null}

                            {/* Campos Técnicos */}
                            <div className="space-y-0.5 my-auto overflow-hidden py-0.5">
                              {ficha.fabric && (
                                <div className="flex items-baseline justify-between gap-1 overflow-hidden">
                                  <span className="text-[6px] font-medium text-zinc-400 shrink-0">Tecido:</span>
                                  <span className="text-[6.5px] font-bold text-zinc-600 dark:text-zinc-300 truncate text-right">
                                    {ficha.fabric}
                                  </span>
                                </div>
                              )}
                              {ficha.grade && (
                                <div className="flex items-baseline justify-between gap-1 overflow-hidden">
                                  <span className="text-[6px] font-medium text-zinc-400 shrink-0">Grade:</span>
                                  <span className="text-[6.5px] font-bold text-zinc-600 dark:text-zinc-300 truncate text-right">
                                    {ficha.grade}
                                  </span>
                                </div>
                              )}
                              {ficha.combination && (
                                <div className="flex items-baseline justify-between gap-1 overflow-hidden">
                                  <span className="text-[6px] font-medium text-zinc-400 shrink-0">Comb:</span>
                                  <span className="text-[6.5px] font-bold text-zinc-600 dark:text-zinc-300 truncate text-right">
                                    {ficha.combination}
                                  </span>
                                </div>
                              )}
                              {ficha.machine && (
                                <div className="flex items-baseline justify-between gap-1 overflow-hidden">
                                  <span className="text-[6px] font-medium text-zinc-400 shrink-0">Máq:</span>
                                  <span className="text-[6.5px] font-bold text-zinc-600 dark:text-zinc-300 truncate text-right">
                                    {ficha.machine}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Rodapé interno de campos */}
                            <div className="pt-0.5 border-t border-zinc-200/60 dark:border-zinc-800 flex items-center justify-between text-[6px] shrink-0 text-zinc-400">
                              <span className="truncate max-w-[55%]">{ficha.designer || ''}</span>
                              {ficha.price && (
                                <span className="font-bold text-zinc-700 dark:text-zinc-300 shrink-0">
                                  {ficha.price}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Micro Paleta / Linhas Técnicas no Rodapé do Documento */}
                      <div className="pt-1 mt-1 border-t border-zinc-100 dark:border-zinc-700/50 shrink-0 flex items-center justify-between">
                        {ficha.colors && ficha.colors.length > 0 ? (
                          <div className="flex items-center gap-0.5 overflow-hidden">
                            {ficha.colors.slice(0, 4).map((c, i) => (
                              <span
                                key={i}
                                className="w-1.5 h-1.5 rounded-2xs border border-black/20 shrink-0"
                                style={{ backgroundColor: c.hex }}
                              />
                            ))}
                            {ficha.colors.length > 4 && (
                              <span className="text-[6px] font-bold text-zinc-400">+{ficha.colors.length - 4}</span>
                            )}
                          </div>
                        ) : (
                          <div className="h-1 w-5 bg-zinc-100 dark:bg-zinc-700/40 rounded-full" />
                        )}
                        <span className="flex items-center gap-0.5 text-[7px] font-bold text-zinc-400 dark:text-zinc-500 shrink-0" title={`${group.fichas.length} ${group.fichas.length === 1 ? 'ficha nesta referência' : 'fichas nesta referência'}`}>
                          <FileText className="w-2.5 h-2.5 text-zinc-300 dark:text-zinc-600 shrink-0" />
                          <span>{group.fichas.length}</span>
                        </span>
                      </div>
                    </div>

                    {/* Abaixo de cada miniatura exibir SOMENTE a referência */}
                    <span className="mt-1 text-[11px] sm:text-xs font-bold text-zinc-800 dark:text-zinc-200 text-center truncate w-full px-0.5 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors">
                      {group.refCode}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 2: Flat List View */}
      {itemViewMode === 'list' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-3.5 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
              {allFilteredFichas.length} {allFilteredFichas.length === 1 ? 'ficha técnica' : 'fichas técnicas'}
            </span>
          </div>
          {allFilteredFichas.length === 0 ? (
            <div className="text-center py-16">
              <Layers className="w-12 h-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-3" />
              <p className="text-xs text-zinc-400">Nenhuma ficha encontrada.</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {allFilteredFichas.map(ficha => {
                const isSub = ficha.type === 'sublimation';
                return (
                  <div
                    key={ficha.id}
                    className="p-3 sm:px-4 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
                    onClick={() => onOpenFicha(ficha)}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-12 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden shrink-0">
                        {ficha.imageData ? (
                          <img src={ficha.imageData} alt="" className="w-full h-full object-contain" />
                        ) : (
                          <FileText className="w-4 h-4 text-zinc-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                            {ficha.code || 'S/ REF'}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                              isSub
                                ? 'bg-zinc-100 dark:bg-black text-zinc-900 dark:text-zinc-200'
                                : 'bg-zinc-100 dark:bg-black text-zinc-900 dark:text-zinc-200'
                            }`}
                          >
                            {isSub ? 'Sublimação' : 'Silk'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                          {ficha.combination || 'Combinação Padrão'} • {ficha.designer || 'Sem designer'} • {ficha.fabric || 'Tecido não especificado'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleQuickDownloadPdf(ficha);
                        }}
                        className="p-1.5 text-zinc-400 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        title="Baixar PDF"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onOpenFicha(ficha);
                        }}
                        className="px-3 py-1 bg-black hover:bg-black text-white rounded-lg text-xs font-bold transition"
                      >
                        Abrir
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 3: Grouped by Reference Folders */}
      {itemViewMode === 'folders' && (
        <div className="space-y-6">
          {filteredGroups.map(group => {
          const groupTab = groupFilterTab[group.cleanCode] || 'all';
          const displayedFichas = group.fichas.filter(f => {
            if (groupTab === 'silk') return f.type !== 'sublimation';
            if (groupTab === 'sublimation') return f.type === 'sublimation';
            return true;
          });

          const hasSilk = group.silkFichas.length > 0;
          const hasSub = group.sublimationFichas.length > 0;
          const isDownloadingAll = downloadingGroupRef === group.cleanCode;
          const isExpanded = !!expandedGroups[group.cleanCode];
          const isAddingFicha = pendingActionIds.has(`reference:${group.cleanCode}`);

          return (
            <div
              key={group.cleanCode}
              className="bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-2xl shadow-xs overflow-hidden transition-all hover:border-zinc-300 dark:hover:border-zinc-700"
            >
              {/* Group Header: Minimized Bar (Click anywhere to expand/collapse) */}
              <div
                onClick={() => toggleGroup(group.cleanCode)}
                className={`p-3.5 sm:p-4.5 bg-zinc-50/70 dark:bg-zinc-800/40 cursor-pointer select-none transition-colors hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 flex flex-col md:flex-row md:items-center justify-between gap-3.5 ${
                  isExpanded ? 'border-b border-zinc-200/80 dark:border-zinc-800/80' : ''
                }`}
              >
                <div className="flex items-start sm:items-center gap-3">
                  {/* Chevron Toggle Indicator */}
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all shrink-0 ${
                      isExpanded
                        ? 'bg-black text-white shadow-2xs rotate-0'
                        : 'bg-zinc-200/70 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 -rotate-90'
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>

                  {/* Miniatura Quadrada Compacta da Referência (32x32px 1:1, alinhada ao chevron) */}
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      const fileInput = document.getElementById(`thumb-upload-${group.cleanCode}`);
                      if (fileInput) fileInput.click();
                    }}
                    className="w-8 h-8 aspect-square rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200/90 dark:border-zinc-700/80 shrink-0 flex items-center justify-center p-0.5 relative overflow-hidden shadow-2xs group/thumb transition hover:border-zinc-700 hover:ring-2 hover:ring-zinc-700/20 cursor-pointer"
                    title={
                      group.previewImage
                        ? `Miniatura da Ref: ${group.refCode} (Clique para alterar estampa)`
                        : `Anexar miniatura de estampa para Ref: ${group.refCode}`
                    }
                  >
                    {group.previewImage ? (
                      <img
                        src={group.previewImage}
                        alt={`Miniatura ${group.refCode}`}
                        className="w-full h-full object-contain rounded-md transition-transform duration-200 group-hover/thumb:scale-110"
                      />
                    ) : (
                      <ImageIcon className="w-4 h-4 text-zinc-400 group-hover/thumb:text-zinc-900 transition-colors" />
                    )}

                    {/* Input invisível para anexar/trocar imagem diretamente na miniatura */}
                    <input
                      id={`thumb-upload-${group.cleanCode}`}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          const dataUrl = ev.target?.result as string;
                          if (dataUrl && group.fichas.length > 0) {
                            const updatedFicha = {
                              ...group.fichas[0],
                              imageData: dataUrl,
                              images: [dataUrl],
                              sublimationGallery: [dataUrl],
                            };
                            const saveFicha = onSaveFicha;
                            if (saveFicha) {
                              void runLibraryAction(
                                `ficha:${updatedFicha.id}`,
                                async () => {
                                  const feedback = await saveFicha(updatedFicha);
                                  onShowToast(feedback?.message || `Miniatura da Ref: ${group.refCode} atualizada com sucesso!`, feedback?.type || 'success');
                                },
                                'Não foi possível salvar a miniatura.',
                              );
                            }
                          }
                        };
                        reader.readAsDataURL(file);
                        e.target.value = '';
                      }}
                    />

                    {/* Badge se houver mais de 1 estampa cadastrada na referência */}
                    {group.fichas.filter(f => f.imageData).length > 1 && (
                      <span
                        className="absolute bottom-0.2 right-0.2 px-0.8 py-0.1 rounded bg-black/80 text-[6.5px] font-black text-white leading-none shadow-xs"
                        title={`${group.fichas.filter(f => f.imageData).length} estampas cadastradas`}
                      >
                        +{group.fichas.filter(f => f.imageData).length - 1}
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-black text-zinc-900 dark:text-zinc-100 tracking-tight">
                        Ref: {group.refCode}
                      </h2>

                      {/* Total Fichas in Group Pill */}
                      <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-zinc-200/80 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 leading-none">
                        {group.fichas.length} {group.fichas.length === 1 ? 'Ficha no Grupo' : 'Fichas no Grupo'}
                      </span>

                      {/* Silk Presence Badge */}
                      {hasSilk && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-400/50 flex items-center gap-1 leading-none">
                          <Layers className="w-2.5 h-2.5 text-zinc-900" />
                          <span>Silk ({group.silkFichas.length})</span>
                        </span>
                      )}

                      {/* Sublimation Presence Badge */}
                      {hasSub && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-400/50 flex items-center gap-1 leading-none">
                          <Sparkles className="w-2.5 h-2.5 text-zinc-900" />
                          <span>Sublimação ({group.sublimationFichas.length})</span>
                        </span>
                      )}
                    </div>

                    {/* Metadata Subtitle */}
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-2 flex-wrap">
                      {group.jobLine && (
                        <span>
                          <strong className="text-zinc-700 dark:text-zinc-300">Coleção:</strong> {group.jobLine}
                        </span>
                      )}
                      <span>•</span>
                      <span>
                        <strong className="text-zinc-700 dark:text-zinc-300">Tecido:</strong> {group.fabric}
                      </span>
                      <span>•</span>
                      <span>
                        <strong className="text-zinc-700 dark:text-zinc-300">Desenhista:</strong> {group.designer}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Group Action Buttons: Add Silk, Add Sublimation, Export All, Expand/Minimize */}
                <div
                  className="flex items-center gap-2 flex-wrap self-start md:self-auto"
                  onClick={e => e.stopPropagation()}
                >
                  {/* Add Ficha Silk */}
                  <button
                    type="button"
                    onClick={() => handleAddToReference(group.cleanCode, 'silk')}
                    disabled={isAddingFicha}
                    className="px-2.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-400/60 bg-zinc-50/60 dark:bg-black/30 hover:bg-zinc-100 dark:hover:bg-black/50 text-zinc-900 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-wait"
                    title={`Adicionar nova ficha de Silk à Ref ${group.refCode}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <Layers className="w-3.5 h-3.5" />
                    <span>+ Ficha Silk</span>
                  </button>

                  {/* Add Ficha Sublimation */}
                  <button
                    type="button"
                    onClick={() => handleAddToReference(group.cleanCode, 'sublimation')}
                    disabled={isAddingFicha}
                    className="px-2.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-400/60 bg-zinc-50/60 dark:bg-black/30 hover:bg-zinc-100 dark:hover:bg-black/50 text-zinc-900 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-wait"
                    title={`Adicionar nova ficha de Sublimação à Ref ${group.refCode}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>+ Ficha Sublimação</span>
                  </button>

                  {/* Batch Download PDF for this Reference */}
                  <button
                    type="button"
                    onClick={() => handleDownloadAllGroupPdfs(group)}
                    disabled={isDownloadingAll}
                    className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700/80 text-zinc-700 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 shadow-2xs"
                    title={`Baixar todas as ${group.fichas.length} fichas desta referência em PDF`}
                  >
                    <Download className="w-3.5 h-3.5 text-zinc-500" />
                    <span>{isDownloadingAll ? 'Baixando...' : 'Baixar Todas'}</span>
                  </button>

                  {/* Explicit Expand / Collapse Button */}
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.cleanCode)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                      isExpanded
                        ? 'bg-zinc-200/90 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-600'
                        : 'bg-black hover:bg-black text-white'
                    }`}
                    title={isExpanded ? 'Recolher grupo de fichas' : 'Expandir e abrir grupo de fichas'} aria-pressed={(isExpanded)}
                  >
                    <span>{isExpanded ? 'Minimizar' : 'Ver Fichas'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : 'rotate-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Group Content: Only opened when clicked */}
              {isExpanded && (
                <>
                  {/* Group Sub-Tabs (if the group has multiple sheets or both silk and sublimation) */}
                  {(hasSilk && hasSub) && (
                <div className="px-4 py-2 bg-zinc-100/60 dark:bg-zinc-800/20 border-b border-zinc-200/60 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-zinc-400 mr-1">Filtrar:</span>
                    <button
                      type="button"
                      onClick={() => setGroupFilterTab(prev => ({ ...prev, [group.cleanCode]: 'all' }))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        groupTab === 'all'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800'
                      }`} aria-pressed={(groupTab === 'all')}
                    >
                      Todas ({group.fichas.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGroupFilterTab(prev => ({ ...prev, [group.cleanCode]: 'silk' }))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                        groupTab === 'silk'
                          ? 'bg-black text-white shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-900'
                      }`} aria-pressed={(groupTab === 'silk')}
                    >
                      <Layers className="w-3 h-3" />
                      <span>Silk ({group.silkFichas.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGroupFilterTab(prev => ({ ...prev, [group.cleanCode]: 'sublimation' }))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                        groupTab === 'sublimation'
                          ? 'bg-black text-white shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-900'
                      }`} aria-pressed={(groupTab === 'sublimation')}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Sublimação ({group.sublimationFichas.length})</span>
                    </button>
                  </div>

                  <span className="text-[10px] text-zinc-400 font-medium hidden sm:inline">
                    {displayedFichas.length} {displayedFichas.length === 1 ? 'item' : 'itens'} nesta referência
                  </span>
                </div>
              )}

              {/* Items belonging to this Reference Group */}
              <div className="p-3 sm:p-3.5">
                {false ? (
                  /* Large Previews View (~176px) as requested by user */
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    {displayedFichas.map(ficha => {
                      const isSub = ficha.type === 'sublimation';
                      const isConfirmingDelete = deleteConfirmId === ficha.id;
                      const isPending = pendingActionIds.has(`ficha:${ficha.id}`);

                      return (
                        <div
                          key={ficha.id}
                          className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row items-stretch gap-3.5 transition-all relative ${
                            isSub
                              ? 'bg-zinc-50/20 dark:bg-black/15 border-zinc-300/80 dark:border-zinc-400/40 hover:border-zinc-700'
                              : 'bg-zinc-50/20 dark:bg-black/15 border-zinc-300/80 dark:border-zinc-400/40 hover:border-zinc-700'
                          } hover:shadow-md`}
                        >
                          {/* Previzualização no tamanho solicitado (~176px x 176px) */}
                          <div
                            onClick={() => onOpenFicha(ficha)}
                            className="w-full sm:w-44 sm:h-44 h-48 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200/90 dark:border-zinc-700/80 shrink-0 flex items-center justify-center p-2 relative overflow-hidden shadow-2xs cursor-pointer hover:ring-2 hover:ring-zinc-700/60 transition group"
                            title="Clique para abrir no editor de ficha técnica"
                          >
                            {ficha.imageData ? (
                              <img
                                src={ficha.imageData}
                                alt="Estampa"
                                className="max-h-full max-w-full object-contain rounded transition-transform duration-200 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center text-center p-2">
                                {isSub ? (
                                  <Sparkles className="w-8 h-8 text-zinc-900/80 mb-1.5" />
                                ) : (
                                  <Layers className="w-8 h-8 text-zinc-900/80 mb-1.5" />
                                )}
                                <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">Sem estampa</span>
                                <span className="text-[10px] text-zinc-400 mt-0.5">Clique para anexar</span>
                              </div>
                            )}
                          </div>

                          {/* Conteúdo e Informações Técnicas */}
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              {/* Cabeçalho: Combinação + Badge Silk/Sub */}
                              <div className="flex items-start justify-between gap-2 mb-1.5">
                                <div className="min-w-0">
                                  <h3
                                    onClick={() => onOpenFicha(ficha)}
                                    className="text-sm font-black text-zinc-900 dark:text-zinc-100 truncate cursor-pointer hover:underline"
                                    title={ficha.combination || (isSub ? 'Sublimação' : 'Combinação 1')}
                                  >
                                    {ficha.combination || (isSub ? 'Sublimação' : 'Combinação 1')}
                                  </h3>
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate font-medium">
                                    {ficha.placement || 'Frente Localizada'}
                                    {ficha.background ? ` • ${ficha.background}` : ''}
                                  </p>
                                </div>

                                <span
                                  className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1 shrink-0 ${
                                    isSub
                                      ? 'bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300/60 dark:border-zinc-400/60'
                                      : 'bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300/60 dark:border-zinc-400/60'
                                  }`}
                                >
                                  {isSub ? (
                                    <>
                                      <Sparkles className="w-2.5 h-2.5" />
                                      <span>Sublimação</span>
                                    </>
                                  ) : (
                                    <>
                                      <Layers className="w-2.5 h-2.5" />
                                      <span>Silk</span>
                                    </>
                                  )}
                                </span>
                              </div>

                              {/* Mini especificações técnicas */}
                              <div className="grid grid-cols-2 gap-2 my-2 py-1.5 px-2.5 rounded-lg bg-white/80 dark:bg-zinc-800/60 border border-zinc-200/60 dark:border-zinc-700/60 text-[11px]">
                                <div>
                                  <span className="text-zinc-400 block text-[9px] font-bold uppercase tracking-wider">Máquina</span>
                                  <span className="font-semibold text-zinc-700 dark:text-zinc-200 truncate block">
                                    {ficha.machine || (isSub ? 'Calandra' : 'Carrossel')}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-zinc-400 block text-[9px] font-bold uppercase tracking-wider">
                                    {isSub ? 'Cores' : 'Telas de Silk'}
                                  </span>
                                  <span className="font-semibold text-zinc-700 dark:text-zinc-200 truncate block">
                                    {ficha.colors?.length || 0} {isSub ? 'cores' : 'telas'}
                                  </span>
                                </div>
                              </div>

                              {/* Paleta de Cores/Telas */}
                              <div className="mt-1">
                                <span className="text-[10px] text-zinc-400 font-bold block mb-1">
                                  {isSub ? 'Amostras de Cor:' : 'Cores das Telas:'}
                                </span>
                                {ficha.colors && ficha.colors.length > 0 ? (
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    {ficha.colors.slice(0, 6).map((c, i) => (
                                      <div
                                        key={i}
                                        className="w-5 h-5 rounded-md border border-black/15 shadow-2xs shrink-0 cursor-pointer hover:scale-125 transition-transform"
                                        style={{ backgroundColor: c.hex }}
                                        title={`Tela ${c.tela || i + 1}: ${c.name} (${c.reference}) - ${c.hex}`}
                                      />
                                    ))}
                                    {ficha.colors.length > 6 && (
                                      <span className="text-[10px] font-extrabold text-zinc-400 pl-0.5">
                                        +{ficha.colors.length - 6}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-zinc-400 italic">Nenhuma cor vinculada</span>
                                )}
                              </div>
                            </div>

                            {/* Ações do Card */}
                            <div className="pt-2 mt-2 border-t border-zinc-200/60 dark:border-zinc-800 flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleQuickDownloadPdf(ficha)}
                                  className="p-1.5 text-zinc-400 hover:text-zinc-900 rounded-lg hover:bg-white dark:hover:bg-zinc-800 cursor-pointer transition flex items-center gap-1"
                                  title="Baixar PDF desta ficha"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span className="text-[11px] font-bold hidden sm:inline">PDF</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDuplicate(ficha)}
                                  disabled={isPending}
                                  className="p-1.5 text-zinc-400 hover:text-zinc-900 rounded-lg hover:bg-white dark:hover:bg-zinc-800 cursor-pointer transition flex items-center gap-1"
                                  title="Duplicar combinação nesta mesma referência"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span className="text-[11px] font-bold hidden sm:inline">Duplicar</span>
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenFicha(ficha)}
                                  className={`px-3 py-1.5 text-xs font-bold rounded-lg text-white transition flex items-center gap-1.5 shadow-2xs cursor-pointer ${
                                    isSub
                                      ? 'bg-black hover:bg-black'
                                      : 'bg-black hover:bg-black'
                                  }`}
                                >
                                  <Edit2 className="w-3 h-3" />
                                  <span>Abrir Ficha</span>
                                </button>

                                {isConfirmingDelete ? (
                                  <div className="flex items-center gap-0.5 bg-zinc-50 dark:bg-black/60 p-0.5 px-1.5 rounded-lg border border-zinc-300 dark:border-zinc-400">
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(ficha)}
                                      disabled={isPending}
                                      className="text-[10px] font-bold text-zinc-900 dark:text-zinc-200 px-1 hover:underline cursor-pointer"
                                    >
                                      Sim
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteConfirmId(null)}
                                      disabled={isPending}
                                      className="text-[10px] text-zinc-400 px-1 cursor-pointer"
                                    >
                                      Não
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmId(ficha.id)}
                                    disabled={isPending}
                                    className="p-1.5 text-zinc-400 hover:text-zinc-900 rounded-lg hover:bg-white dark:hover:bg-zinc-800 cursor-pointer transition"
                                    title="Excluir ficha"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : false ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {displayedFichas.map(ficha => {
                      const isSub = ficha.type === 'sublimation';
                      const isConfirmingDelete = deleteConfirmId === ficha.id;
                      const isPending = pendingActionIds.has(`ficha:${ficha.id}`);

                      return (
                        <div
                          key={ficha.id}
                          className={`rounded-xl border p-2.5 sm:p-3 flex items-center gap-3 transition-all relative ${
                            isSub
                              ? 'bg-zinc-50/20 dark:bg-black/15 border-zinc-300/80 dark:border-zinc-400/40 hover:border-zinc-700'
                              : 'bg-zinc-50/20 dark:bg-black/15 border-zinc-300/80 dark:border-zinc-400/40 hover:border-zinc-700'
                          } hover:shadow-xs`}
                        >
                          {/* Miniatura da Estampa (Thumbnail) */}
                          <div
                            onClick={() => onOpenFicha(ficha)}
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200/90 dark:border-zinc-700/80 shrink-0 flex items-center justify-center p-1 relative overflow-hidden shadow-2xs cursor-pointer hover:ring-2 hover:ring-zinc-700/60 transition group"
                            title="Clique para abrir no editor de ficha técnica"
                          >
                            {ficha.imageData ? (
                              <img
                                src={ficha.imageData}
                                alt="Miniatura da Estampa"
                                className="max-h-full max-w-full object-contain rounded-lg transition-transform duration-200 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center text-center p-1">
                                {isSub ? (
                                  <Sparkles className="w-5 h-5 text-zinc-900/80" />
                                ) : (
                                  <Layers className="w-5 h-5 text-zinc-900/80" />
                                )}
                                <span className="text-[8px] font-bold text-zinc-400 mt-1 leading-none">Sem estampa</span>
                              </div>
                            )}
                          </div>

                          {/* Center Details */}
                          <div className="flex-1 min-w-0">
                            {/* Title & Badge */}
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <h3
                                onClick={() => onOpenFicha(ficha)}
                                className="text-xs font-black text-zinc-900 dark:text-zinc-100 truncate cursor-pointer hover:underline"
                                title={ficha.combination || (isSub ? 'Sublimação' : 'Combinação 1')}
                              >
                                {ficha.combination || (isSub ? 'Sublimação' : 'Combinação 1')}
                              </h3>

                              <span
                                className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded-md leading-none shrink-0 ${
                                  isSub
                                    ? 'bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-400/60'
                                    : 'bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-400/60'
                                }`}
                              >
                                {isSub ? 'Sublimação' : 'Silk'}
                              </span>
                            </div>

                            {/* Placement & Background */}
                            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate mb-1">
                              {ficha.placement || 'Frente Localizada'}
                              {ficha.background ? ` • ${ficha.background}` : ''}
                            </p>

                            {/* Color Swatches Strip (Mini dots) */}
                            <div className="flex items-center gap-1">
                              {ficha.colors && ficha.colors.length > 0 ? (
                                <div className="flex items-center gap-1 overflow-hidden">
                                  {ficha.colors.slice(0, 5).map((c, i) => (
                                    <div
                                      key={i}
                                      className="w-3.5 h-3.5 rounded-xs border border-black/15 shadow-2xs shrink-0 cursor-pointer hover:scale-125 transition-transform"
                                      style={{ backgroundColor: c.hex }}
                                      title={`Tela ${c.tela || i + 1}: ${c.name} (${c.reference})`}
                                    />
                                  ))}
                                  {ficha.colors.length > 5 && (
                                    <span className="text-[9px] font-bold text-zinc-400 pl-0.5">
                                      +{ficha.colors.length - 5}
                                    </span>
                                  )}
                                  <span className="text-[9px] text-zinc-400 ml-1">
                                    ({ficha.colors.length} {isSub ? 'cores' : 'telas'})
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[9px] text-zinc-400 italic">Sem cores</span>
                              )}
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1 shrink-0">
                            {/* Download PDF button */}
                            <button
                              type="button"
                              onClick={() => handleQuickDownloadPdf(ficha)}
                              className="p-1 text-zinc-400 hover:text-zinc-900 rounded-md hover:bg-white dark:hover:bg-zinc-800 cursor-pointer transition"
                              title="Baixar PDF desta ficha"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>

                            {/* Duplicate within reference */}
                            <button
                              type="button"
                              onClick={() => handleDuplicate(ficha)}
                              disabled={isPending}
                              className="p-1 text-zinc-400 hover:text-zinc-900 rounded-md hover:bg-white dark:hover:bg-zinc-800 cursor-pointer transition"
                              title="Duplicar combinação nesta mesma referência"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            {/* Open in Editor */}
                            <button
                              type="button"
                              onClick={() => onOpenFicha(ficha)}
                              className={`px-2 py-1 text-xs font-bold rounded-lg text-white transition flex items-center gap-1 shadow-2xs cursor-pointer ${
                                isSub
                                  ? 'bg-black hover:bg-black'
                                  : 'bg-black hover:bg-black'
                              }`}
                              title="Abrir no editor A4"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Abrir</span>
                            </button>

                            {/* Delete button with confirmation */}
                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-0.5 bg-zinc-50 dark:bg-black/60 p-0.5 px-1 rounded-md border border-zinc-300 dark:border-zinc-400">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(ficha)}
                                  disabled={isPending}
                                  className="text-[9px] font-bold text-zinc-900 dark:text-zinc-200 px-0.5 hover:underline cursor-pointer"
                                >
                                  Sim
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmId(null)}
                                  disabled={isPending}
                                  className="text-[9px] text-zinc-400 px-0.5 cursor-pointer"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(ficha.id)}
                                disabled={isPending}
                                className="p-1 text-zinc-400 hover:text-zinc-900 rounded-md hover:bg-white dark:hover:bg-zinc-800 cursor-pointer transition"
                                title="Excluir ficha"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Ultra-Compact Minimal List Rows */
                  <div className="space-y-1.5">
                    {displayedFichas.map(ficha => {
                      const isSub = ficha.type === 'sublimation';
                      const isConfirmingDelete = deleteConfirmId === ficha.id;
                      const isPending = pendingActionIds.has(`ficha:${ficha.id}`);

                      return (
                        <div
                          key={ficha.id}
                          className={`rounded-lg border px-3 py-1.5 flex items-center justify-between gap-3 text-xs transition ${
                            isSub
                              ? 'bg-zinc-50/15 dark:bg-black/10 border-zinc-300/60 dark:border-zinc-400/40 hover:border-zinc-700'
                              : 'bg-zinc-50/15 dark:bg-black/10 border-zinc-300/60 dark:border-zinc-400/40 hover:border-zinc-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Mini Preview 28x28 */}
                            <div
                              onClick={() => onOpenFicha(ficha)}
                              className="w-7 h-7 rounded bg-white dark:bg-zinc-800 border shrink-0 flex items-center justify-center p-0.5 overflow-hidden cursor-pointer"
                              title="Abrir ficha"
                            >
                              {ficha.imageData ? (
                                <img src={ficha.imageData} alt="" className="max-h-full max-w-full object-contain" />
                              ) : isSub ? (
                                <Sparkles className="w-3.5 h-3.5 text-zinc-900" />
                              ) : (
                                <Layers className="w-3.5 h-3.5 text-zinc-900" />
                              )}
                            </div>

                            <span
                              className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded shrink-0 ${
                                isSub
                                  ? 'bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200'
                                  : 'bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200'
                              }`}
                            >
                              {isSub ? 'Sublimação' : 'Silk'}
                            </span>

                            <span
                              onClick={() => onOpenFicha(ficha)}
                              className="font-bold text-zinc-900 dark:text-zinc-100 truncate cursor-pointer hover:underline"
                            >
                              {ficha.combination || (isSub ? 'Sublimação 1' : 'Combinação 1')}
                            </span>

                            <span className="text-[11px] text-zinc-400 truncate hidden sm:inline">
                              {ficha.placement || 'Frente Localizada'}
                            </span>

                            {/* Mini swatches */}
                            <div className="hidden md:flex items-center gap-1">
                              {ficha.colors?.slice(0, 4).map((c, i) => (
                                <div
                                  key={i}
                                  className="w-3 h-3 rounded-xs border border-black/15 shadow-2xs"
                                  style={{ backgroundColor: c.hex }}
                                  title={`${c.name} (${c.reference})`}
                                />
                              ))}
                              <span className="text-[10px] text-zinc-400">
                                {ficha.colors?.length || 0} {isSub ? 'cores' : 'telas'}
                              </span>
                            </div>
                          </div>

                          {/* Row Actions */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleQuickDownloadPdf(ficha)}
                              className="p-1 text-zinc-400 hover:text-zinc-900 rounded cursor-pointer"
                              title="Baixar PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDuplicate(ficha)}
                              disabled={isPending}
                              className="p-1 text-zinc-400 hover:text-zinc-900 rounded cursor-pointer"
                              title="Duplicar combinação"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenFicha(ficha)}
                              className={`px-2 py-0.5 text-[11px] font-bold rounded text-white cursor-pointer ${
                                isSub ? 'bg-black hover:bg-black' : 'bg-black hover:bg-black'
                              }`}
                            >
                              Abrir
                            </button>

                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-1 bg-zinc-50 dark:bg-black/60 px-1 py-0.5 rounded border border-zinc-300 dark:border-zinc-400">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(ficha)}
                                  disabled={isPending}
                                  className="text-[10px] font-bold text-zinc-900 hover:underline cursor-pointer"
                                >
                                  Sim
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmId(null)}
                                  disabled={isPending}
                                  className="text-[10px] text-zinc-400 cursor-pointer"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(ficha.id)}
                                disabled={isPending}
                                className="p-1 text-zinc-400 hover:text-zinc-900 rounded cursor-pointer"
                                title="Excluir"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      );
    })}
        </div>
      )}

      {/* Empty State */}
      {itemViewMode === 'folders' && filteredGroups.length === 0 && (
        <div className="text-center py-20 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
          <FolderKanban className="w-12 h-12 text-zinc-300 dark:text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-zinc-800 dark:text-zinc-200">
            Nenhuma referência encontrada.
          </h3>
          <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
            {search
              ? `Nenhuma ficha corresponde à busca "${search}".`
              : 'Crie uma nova referência para agrupar fichas de Silk e Sublimação.'}
          </p>
          <button
            type="button"
            onClick={onNewFicha}
            className="mt-4 px-4 py-2 bg-black hover:bg-black text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <FilePlus className="w-4 h-4" />
            <span>Criar referência</span>
          </button>
        </div>
      )}
    </div>
  );
};
