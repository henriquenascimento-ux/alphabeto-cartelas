import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  Plus,
  ArrowLeft,
  ArrowRight,
  Download,
  Check,
  Edit2,
  Trash2,
  Lock,
  Sparkles,
  Sun,
  Snowflake,
  LayoutGrid,
  Grid3X3,
  Pipette,
  Eye,
} from 'lucide-react';
import { Palette } from '../types';
import { catalogSampleId } from '../utils/catalogSampleIds';
import { getTabHref, isAppNavigationClick } from '../utils/appRoutes';
import { PaletteDownloadDialog } from './PaletteDownloadDialog';
import { SwatchDownloadDialog } from './SwatchDownloadDialog';
import type { SwatchImageData } from '../utils/swatchImage';
import { comparePaletteRecency, hexToRgb, getItemHex, getItemName, getItemReference, matchesCatalogSearch, normalizePaletteItem, swatchProfileLabel, swatchReference } from '../utils/colorUtils';

/** Other column counts scale the entire 12-column sample, including its information. */
export function getStandardSwatchGrid(
  width: number,
  height: number,
  mode: 'auto' | '12cols' | '14cols' | '10cols' | '8cols' = 'auto'
) {
  const gap = width < 768 ? 4 : width < 1280 ? 6 : 8;

  let cols = 12;
  if (mode === '14cols') {
    cols = 14;
  } else if (mode === '12cols') {
    cols = 12;
  } else if (mode === '10cols') {
    cols = 10;
  } else if (mode === '8cols') {
    cols = 8;
  } else {
    // 'auto' mode adapts to viewport width:
    if (width < 640) {
      cols = 4;
    } else if (width < 960) {
      cols = 8;
    } else if (width < 1200) {
      cols = 10;
    } else {
      cols = 12;
    }
  }

  // The 56-sample capacity keeps the reference size independent of the palette.
  const rows = Math.max(1, Math.ceil(56 / cols));
  const baseCardWidth = Math.max(1, (width - 11 * gap) / 12);
  const baseCardHeight = Math.max(128, (height - 4 * gap) / 5);
  const cardWidth = Math.max(0, (width - (cols - 1) * gap) / cols);
  const scale = cardWidth / baseCardWidth;
  const cardHeight = baseCardHeight * scale;

  return { cols, rows, gap, cardWidth, cardHeight, baseCardWidth, baseCardHeight, scale };
}

function PalettePreview({ palette, query, activePrinterId, printerOverrides }: {
  palette: Palette;
  query: string;
  activePrinterId: string;
  printerOverrides: Record<string, string>;
}) {
  const colors = palette.items.map((item, index) => {
    const name = getItemName(item);
    const reference = getItemReference(item);
    const hex = getItemHex(item, activePrinterId, printerOverrides, `${palette.id}:${index}`);
    return {
      name,
      reference,
      hex,
      matches: Boolean(query) && (
        matchesCatalogSearch(name, query) ||
        matchesCatalogSearch(reference, query) ||
        matchesCatalogSearch(hex, query)
      ),
    };
  });
  const matchingColors = colors.filter(color => color.matches);

  return (
    <div className="palette-preview flex-1 min-h-0 flex flex-col my-1 w-full">
      {matchingColors.length > 0 && (
        <p className="shrink-0 truncate px-1 pb-1 text-[10px] font-semibold text-zinc-900 dark:text-zinc-200" title={matchingColors.map(color => `${color.name} · ${color.reference}`).join(', ')}>
          {matchingColors.length} {matchingColors.length === 1 ? 'cor encontrada' : 'cores encontradas'}: {matchingColors[0].name} · {matchingColors[0].reference}
          {matchingColors.length > 1 ? ` (+${matchingColors.length - 1})` : ''}
        </p>
      )}
      <div
        className="grid content-start gap-[2px] p-1.5 rounded-lg bg-zinc-50/90 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800/60 w-full flex-1 min-h-0 overflow-hidden"
        style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
      >
        {colors.map((color, index) => (
          <div
            key={index}
            className={`w-full aspect-square rounded-[2px] border hover:scale-135 hover:z-20 hover:shadow-md transition-all duration-100 cursor-pointer ${color.matches ? 'border-zinc-700 ring-2 ring-inset ring-zinc-700' : 'border-black/10 dark:border-white/10'}`}
            style={{ backgroundColor: color.hex }}
            title={`${color.name} (${color.reference}) - ${color.hex}`}
          />
        ))}
      </div>
    </div>
  );
}

interface Props {
  palettes: Palette[];
  selectedPaletteId: string | null;
  onSelectPalette: (id: string | null) => void;
  printerOverrides: Record<string, string>;
  activePrinterName: string;
  activePrinterId?: string;
  isAdminUnlocked: boolean;
  onRequestAdminUnlock: () => void;
  onOpenNewPaletteModal: () => void;
  onOpenEditColorModal: (data: {
    name: string;
    reference: string;
    hex: string;
    paletteId: string;
    colorIndex: number;
    paletteTitle: string;
    linha1?: string;
    linha2?: string;
    fio?: string;
    c?: string;
  }) => void;
  onAddColorToPalette: (paletteId: string) => void;
  onDeleteColorFromPalette: (paletteId: string, index: number) => void;
  onShowToast: (message: string) => void;
}

export const CartelasView: React.FC<Props> = ({
  palettes,
  selectedPaletteId,
  onSelectPalette,
  printerOverrides,
  activePrinterName,
  activePrinterId = 'cores-digitais',
  isAdminUnlocked,
  onRequestAdminUnlock,
  onOpenNewPaletteModal,
  onOpenEditColorModal,
  onAddColorToPalette,
  onDeleteColorFromPalette,
  onShowToast,
}) => {
  const [filterSeason, setFilterSeason] = useState<'all' | 'summer' | 'winter'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailColorSearch, setDetailColorSearch] = useState('');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [showPaletteDownload, setShowPaletteDownload] = useState(false);
  const [downloadSample, setDownloadSample] = useState<(SwatchImageData & { cardElement: HTMLElement }) | null>(null);
  const [overviewCols, setOverviewCols] = useState<'6cols' | '5cols' | '4cols'>('6cols');
  const [detailMode, setDetailMode] = useState<'auto' | '12cols' | '14cols' | '10cols' | '8cols'>('auto');
  const [mobileDetailLayout, setMobileDetailLayout] = useState<'grid' | 'grid3' | 'grid4' | 'list'>('grid4');

  // Active detailed palette
  const activePalette = useMemo(() => {
    if (!selectedPaletteId) return null;
    return palettes.find(p => p.id === selectedPaletteId) || null;
  }, [palettes, selectedPaletteId]);

  // Measure the detailed viewport to preserve the 12-column reference proportions.
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.scrollTop = 0;
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setContainerSize({ width: rect.width, height: rect.height });
        }
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [selectedPaletteId, activePalette?.id]);

  // ResizeObserver for dynamic fit-to-screen without scrollbars (Overview View)
  const overviewContainerRef = useRef<HTMLDivElement>(null);
  const [overviewContainerSize, setOverviewContainerSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  useEffect(() => {
    if (!overviewContainerRef.current) return;
    const updateSize = () => {
      if (overviewContainerRef.current) {
        const rect = overviewContainerRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setOverviewContainerSize({ width: rect.width, height: rect.height });
        }
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(overviewContainerRef.current);
    return () => observer.disconnect();
  }, [selectedPaletteId, activePalette?.id]);

  // Overview dynamic column count that fills the screen width
  const overviewColsCount = useMemo(() => {
    const width = overviewContainerSize.width || (typeof window !== 'undefined' ? window.innerWidth - 260 : 1200);

    if (overviewCols === '4cols') {
      return width < 768 ? 2 : width < 1024 ? 3 : 4;
    } else if (overviewCols === '5cols') {
      return width < 768 ? 2 : width < 1024 ? 3 : 5;
    } else {
      // '6cols' (default)
      return width < 768 ? 2 : width < 1024 ? 3 : width < 1280 ? 4 : 6;
    }
  }, [overviewContainerSize.width, overviewCols]);

  // Next / Previous navigation
  const currentIndex = activePalette ? palettes.findIndex(p => p.id === activePalette.id) : -1;
  const prevPalette = currentIndex > 0 ? palettes[currentIndex - 1] : null;
  const nextPalette = currentIndex >= 0 && currentIndex < palettes.length - 1 ? palettes[currentIndex + 1] : null;

  // Filtered palettes list
  const filteredPalettes = useMemo(() => {
    const query = searchQuery.trim();
    const matches = palettes.filter(p => {
      const matchesSeason =
        filterSeason === 'all' || p.season === filterSeason;
      const matchesSearch =
        !query ||
        matchesCatalogSearch(p.title, query) ||
        matchesCatalogSearch(p.seasonLabel, query) ||
        p.items.some((item, index) => {
          const key = `${p.id}:${index}`;
          return (
            matchesCatalogSearch(getItemName(item), query) ||
            matchesCatalogSearch(getItemReference(item), query) ||
            matchesCatalogSearch(getItemHex(item, activePrinterId, printerOverrides, key), query)
          );
        });
      return matchesSeason && matchesSearch;
    });
    return query ? matches.sort((a, b) => comparePaletteRecency(a.title, b.title)) : matches;
  }, [palettes, filterSeason, searchQuery, activePrinterId, printerOverrides]);

  // Split into Summer and Winter categories for two distinct boxes
  const summerPalettes = useMemo(() => {
    return filteredPalettes.filter(p => p.season === 'summer');
  }, [filteredPalettes]);

  const winterPalettes = useMemo(() => {
    return filteredPalettes.filter(p => p.season === 'winter');
  }, [filteredPalettes]);

  // Filtered colors inside detailed view
  const detailedColors = useMemo(() => {
    if (!activePalette) return [];
    const q = detailColorSearch.trim();
    return activePalette.items
      .map((item, index) => {
        const key = `${activePalette.id}:${index}`;
        const hex = getItemHex(item, activePrinterId, printerOverrides, key);
        const name = getItemName(item);
        const reference = getItemReference(item);
        return {
          name,
          reference,
          hex,
          index,
          item,
        };
      })
      .filter(c => {
        if (!q) return true;
        return (
          matchesCatalogSearch(c.name, q) ||
          matchesCatalogSearch(c.reference, q) ||
          matchesCatalogSearch(c.hex, q)
        );
      });
  }, [activePalette, detailColorSearch, activePrinterId, printerOverrides]);

  const openedSample = useRef('');
  useEffect(() => {
    function reveal() {
      const hash = window.location.hash.slice(1);
      const address = window.location.pathname + window.location.hash;
      if (!activePalette || !/^amostra-[a-zA-Z0-9_-]+$/.test(hash) || openedSample.current === address) return;
      const card = document.getElementById(hash);
      if (!card || !containerRef.current?.contains(card)) return;
      card.scrollIntoView({ block: 'center' });
      openedSample.current = address;
    }
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, [activePalette, detailedColors]);

  const handleCopyHex = (hex: string, name?: string) => {
    navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    onShowToast(`${name ? `${name}: ` : ''}HEX ${hex} copiado!`);
    setTimeout(() => setCopiedHex(null), 1800);
  };

  // -------------------------------------------------------------
  // DETAILED VIEW OF A SINGLE PALETTE
  // -------------------------------------------------------------
  if (activePalette) {
    const width = containerSize.width || (typeof window !== 'undefined' ? window.innerWidth - 260 : 1200);
    const height = containerSize.height || (typeof window !== 'undefined' ? window.innerHeight - 130 : 650);

    const standardGrid = getStandardSwatchGrid(width, height, detailMode);

    const gridStyle = {
      display: 'grid',
      width: '100%',
      height: 'auto',
      gridTemplateColumns: `repeat(${standardGrid.cols}, minmax(0, 1fr))`,
      gridTemplateRows: `repeat(${Math.ceil(detailedColors.length / standardGrid.cols)}, ${standardGrid.cardHeight}px)`,
      gap: `${standardGrid.gap}px`,
      alignContent: 'start',
      '--palette-base-card-width': `${standardGrid.baseCardWidth}px`,
      '--palette-base-card-height': `${standardGrid.baseCardHeight}px`,
      '--palette-card-scale': standardGrid.scale,
    } as React.CSSProperties;

    return (
      <div className="cartelas-view cartelas-detail h-full w-full flex flex-col min-h-0 animate-in fade-in duration-200 gap-1.5 sm:gap-2" data-mobile-layout={mobileDetailLayout}>
        {/* Compact Toolbar for opened Cartela */}
        <div className="cartelas-toolbar shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
          {/* Left: Back button + Title & Season */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              id="back-to-palettes-btn"
              onClick={() => onSelectPalette(null)}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition shrink-0 cursor-pointer"
              title="Voltar para todas as cartelas"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="palette-heading flex flex-wrap items-center gap-2 min-w-0">
              <h1 className="palette-title text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100 whitespace-normal break-words leading-snug">
                {activePalette.title}
              </h1>
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                  activePalette.season === 'summer'
                    ? 'bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200'
                    : 'bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200'
                }`}
              >
                {activePalette.seasonLabel}
              </span>
              <span className="palette-summary text-[11px] text-zinc-400 shrink-0 hidden md:inline">
                ({activePalette.items.length} cores · {activePrinterName})
              </span>
            </div>
          </div>

          {/* Right: Controls, Navigation & Actions */}
          <div className="palette-controls flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Search Input */}
            <div className="palette-search relative w-28 sm:w-36 md:w-44">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={detailColorSearch}
                onChange={e => setDetailColorSearch(e.target.value)}
                placeholder="Buscar cor..."
                aria-label="Buscar cor, Pantone ou HEX"
                className="w-full pl-8 pr-2 py-1 text-xs bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-zinc-700 text-zinc-900 dark:text-zinc-100"
              />
            </div>

            {/* Standard Size & Columns Indicator / Switcher */}
            <div className="palette-desktop-density flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-zinc-200/70 dark:border-zinc-700/70">
              <button
                type="button"
                onClick={() => setDetailMode('auto')}
                className={`px-2 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
                  detailMode === 'auto' || detailMode === '12cols'
                    ? 'bg-black text-white shadow-xs font-bold'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
                title="Padrão de 12 colunas" aria-pressed={(detailMode === 'auto' || detailMode === '12cols')}
              >
                <Check className="w-3 h-3" />
                <span className="hidden sm:inline">Padrão 12 Col</span>
                <span className="sm:hidden">12 Col</span>
              </button>

              <button
                type="button"
                onClick={() => setDetailMode('14cols')}
                className={`px-2 py-1 rounded-md text-xs font-semibold hidden xl:flex items-center gap-1 transition cursor-pointer ${
                  detailMode === '14cols'
                    ? 'bg-black text-white shadow-xs font-bold'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
                title="14 colunas, mantendo a proporção do padrão de 12" aria-pressed={(detailMode === '14cols')}
              >
                <span>14 Col</span>
              </button>

              <button
                type="button"
                onClick={() => setDetailMode('10cols')}
                className={`px-2 py-1 rounded-md text-xs font-semibold hidden md:flex items-center gap-1 transition cursor-pointer ${
                  detailMode === '10cols'
                    ? 'bg-black text-white shadow-xs font-bold'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
                title="10 colunas, mantendo a proporção do padrão de 12" aria-pressed={(detailMode === '10cols')}
              >
                <span>10 Col</span>
              </button>

              <button
                type="button"
                onClick={() => setDetailMode('8cols')}
                className={`px-2 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
                  detailMode === '8cols'
                    ? 'bg-black text-white shadow-xs font-bold'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
                title="8 colunas, mantendo a proporção do padrão de 12" aria-pressed={(detailMode === '8cols')}
              >
                <Grid3X3 className="w-3 h-3" />
                <span>8 Col</span>
              </button>
            </div>

            <div className="palette-mobile-density" role="group" aria-label="Visualização das cores no celular">
              <button type="button" aria-pressed={mobileDetailLayout === 'grid'} onClick={() => setMobileDetailLayout('grid')}>
                <LayoutGrid className="w-4 h-4" /> 2 colunas
              </button>
              <button type="button" aria-pressed={mobileDetailLayout === 'grid3'} onClick={() => setMobileDetailLayout('grid3')}>
                <Grid3X3 className="w-4 h-4" /> 3 colunas
              </button>
              <button type="button" aria-pressed={mobileDetailLayout === 'grid4'} onClick={() => setMobileDetailLayout('grid4')}>
                <Grid3X3 className="w-4 h-4" /> 4 colunas
              </button>
              <button type="button" aria-pressed={mobileDetailLayout === 'list'} onClick={() => setMobileDetailLayout('list')}>
                Lista
              </button>
            </div>

            {/* Previous palette */}
            <button
              type="button"
              disabled={!prevPalette}
              onClick={() => prevPalette && onSelectPalette(prevPalette.id)}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer flex items-center gap-1"
              title={prevPalette ? `Anterior: ${prevPalette.title}` : 'Sem cartela anterior'}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden xl:inline text-[11px]">Ant</span>
            </button>

            {/* Next palette */}
            <button
              type="button"
              disabled={!nextPalette}
              onClick={() => nextPalette && onSelectPalette(nextPalette.id)}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer flex items-center gap-1"
              title={nextPalette ? `Próxima: ${nextPalette.title}` : 'Sem próxima cartela'}
            >
              <span className="hidden xl:inline text-[11px]">Próx</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            {/* Download the complete palette. */}
            <button
              type="button"
              id="export-palette-btn"
              onClick={() => setShowPaletteDownload(true)}
              aria-haspopup="dialog"
              aria-label="Baixar cartela completa"
              className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1 transition cursor-pointer"
              title="Baixar cartela em PDF, PNG ou JPG"
            >
              <Download className="w-3.5 h-3.5 text-zinc-900" />
              <span>Baixar cartela</span>
            </button>

            {/* Add color button (Admin protected) */}
            {isAdminUnlocked ? (
              <button
                type="button"
                id="add-color-to-palette-btn"
                onClick={() => onAddColorToPalette(activePalette.id)}
                className="px-2.5 py-1 rounded-lg bg-black hover:bg-black text-white text-xs font-semibold flex items-center gap-1 shadow-xs transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Nova Cor</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequestAdminUnlock}
                className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-400 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                title="Desbloquear modo edição"
              >
                <Lock className="w-3 h-3" />
                <span className="hidden sm:inline">Editar</span>
              </button>
            )}
          </div>
        </div>

        {showPaletteDownload && <PaletteDownloadDialog
          palette={activePalette}
          catalog={palettes}
          profileId={activePrinterId}
          profileName={activePrinterName}
          overrides={printerOverrides}
          onClose={() => setShowPaletteDownload(false)}
          onShowToast={onShowToast}
        />}

        {downloadSample && <SwatchDownloadDialog sample={downloadSample} onClose={() => setDownloadSample(null)} onShowToast={onShowToast}/>}

        {/* Larger samples may scroll; their information keeps the same proportions. */}
        <div
          ref={containerRef}
          className="palette-detail-scroll flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden"
        >
          {detailedColors.length === 0 ? (
            <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center text-zinc-400">
              <Search className="w-8 h-8 mb-2 opacity-40 text-zinc-400" />
              <p className="text-sm font-semibold">
                Nenhuma cor encontrada com &ldquo;{detailColorSearch}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setDetailColorSearch('')}
                className="mt-2 px-3 py-1 text-xs font-bold text-zinc-900 hover:underline cursor-pointer"
              >
                Limpar busca
              </button>
            </div>
          ) : (
            <div className="palette-color-grid" style={gridStyle}>
              {detailedColors.map(c => {
                const isCopied = copiedHex === c.hex;
                const rgb = hexToRgb(c.hex);
                const formattedRef = swatchReference(c.reference);

                return (
                  <div key={catalogSampleId(c.item, c.index)} id={'amostra-' + catalogSampleId(c.item, c.index)} className="palette-color-cell min-w-0">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleCopyHex(c.hex, c.name)}
                    onKeyDown={event => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        event.currentTarget.click();
                      }
                    }}
                    className="palette-color-card bg-white dark:bg-zinc-900 rounded-lg sm:rounded-xl border border-zinc-200/90 dark:border-zinc-800 shadow-2xs hover:shadow-md hover:border-zinc-300 dark:hover:border-zinc-700 transition-all duration-150 overflow-hidden flex flex-col h-full min-h-0 min-w-0 group select-none cursor-pointer focus:outline-hidden focus-visible:border-zinc-400 dark:focus-visible:border-zinc-500"
                    title={`Copiar ${c.hex}`}
                  >
                    {/* Top Solid Color Swatch Block */}
                    <div
                      className="palette-color-swatch w-full flex-1 min-h-[28px] sm:min-h-[34px] relative cursor-pointer select-none transition-transform group-hover/swatch:opacity-95"
                      style={{ backgroundColor: c.hex }}
                    >
                      <button type="button" onClick={event => {
                        event.stopPropagation();
                        const cardElement = event.currentTarget.closest<HTMLElement>('.palette-color-card');
                        if (cardElement) setDownloadSample({ name: c.name, reference: c.reference, hex: c.hex, profile: activePrinterName, paletteTitle: activePalette.title, cardElement });
                      }} className="palette-color-download absolute top-1.5 left-1.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/95 dark:bg-zinc-900/95 shadow-xs flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:scale-110 active:scale-95 transition cursor-pointer focus-visible:outline-2" style={{right: 'auto'}} title={`Baixar amostra de ${c.name}`} aria-label={`Baixar amostra de ${c.name}`}><Download className="w-3 h-3 sm:w-3.5 sm:h-3.5"/></button>
                      {/* Circle button at top-right with Pipette icon */}
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleCopyHex(c.hex, c.name);
                        }}
                        className="absolute top-1.5 right-1.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/95 dark:bg-zinc-900/95 shadow-xs flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:text-zinc-900 dark:hover:text-zinc-200 hover:scale-110 active:scale-95 transition cursor-pointer"
                        title={`Copiar HEX ${c.hex}`}
                      >
                        <Pipette className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>

                    {/* Bottom Information Card */}
                    <div className="palette-color-info p-1.5 sm:p-2 flex flex-col justify-between shrink-0 bg-white dark:bg-zinc-900 border-t border-zinc-100 dark:border-zinc-800/80">
                      <div className="min-w-0">
                        {/* Name */}
                        <h3
                          className="palette-color-name font-extrabold text-[11px] sm:text-xs md:text-sm text-zinc-900 dark:text-zinc-100 truncate leading-tight tracking-tight"
                          title={c.name}
                        >
                          {c.name}
                        </h3>

                        {/* Reference code */}
                        <p className="palette-color-reference text-[10px] sm:text-[11px] text-zinc-500 dark:text-zinc-400 font-medium truncate mt-0.5 leading-none">
                          {formattedRef}
                        </p>
                      </div>

                      {/* HEX and TPG badge */}
                      <div className="mt-1 pt-1 border-t border-zinc-100/90 dark:border-zinc-800/70">
                        <div className="palette-color-hex-row flex items-center justify-between gap-1 leading-none">
                          <button
                            type="button"
                            onClick={event => {
                              event.stopPropagation();
                              handleCopyHex(c.hex, c.name);
                            }}
                            className="font-mono text-[10px] sm:text-[11px] md:text-xs font-bold text-zinc-900 dark:text-zinc-100 hover:text-zinc-900 transition tracking-tight truncate cursor-pointer"
                            title="Clique para copiar o HEX"
                          >
                            {c.hex.toUpperCase()}
                          </button>
                          <span
                            className={`text-[8px] sm:text-[9px] font-bold px-1 py-0.5 rounded leading-none shrink-0 ${
                              activePrinterId === 'cores-reais'
                                ? 'bg-zinc-50 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300/60 dark:border-zinc-400/60'
                                : activePrinterId === 'cores-digitais'
                                ? 'bg-zinc-50 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300/60 dark:border-zinc-400/60'
                                : 'bg-zinc-50 text-zinc-900 dark:bg-black/60 dark:text-zinc-200 border border-zinc-300/60 dark:border-zinc-400/60'
                            }`}
                            title={
                              activePrinterId === 'cores-reais'
                                ? 'Cor Real Pantone TPG'
                                : activePrinterId === 'cores-digitais'
                                ? 'Cor Digital RGB'
                                : `Perfil de Impressão ${activePrinterName}`
                            }
                          >
                            {swatchProfileLabel(activePrinterId, activePrinterName)}
                          </span>
                        </div>

                        {/* RGB and status */}
                        <div className="palette-color-rgb-row flex items-center justify-between mt-0.5 text-[8.5px] sm:text-[9.5px] font-mono text-zinc-400 dark:text-zinc-500 leading-none">
                          <span className="truncate">
                            RGB {rgb.r},{rgb.g},{rgb.b}
                          </span>
                            <div className="palette-color-actions flex items-center gap-1 shrink-0">
                              {isCopied && <span className="text-[9px] font-bold text-zinc-900 dark:text-zinc-200 shrink-0">Copiado!</span>}
                              <button
                                type="button"
                                onClick={event => {
                                  event.stopPropagation();
                                  const sample = normalizePaletteItem(c.item);
                                  onOpenEditColorModal({
                                    name: c.name,
                                    reference: c.reference,
                                    hex: c.hex,
                                    paletteId: activePalette.id,
                                    colorIndex: c.index,
                                    paletteTitle: activePalette.title,
                                    linha1: sample.linha1,
                                    linha2: sample.linha2,
                                    fio: sample.fio,
                                    c: sample.c,
                                  });
                                }}
                                className="palette-color-details p-0.5 text-zinc-400 hover:text-zinc-900 rounded cursor-pointer"
                                title="Visualizar Edição de Cor"
                                aria-label={`Visualizar Edição de Cor de ${c.name}`}
                              >
                                <Eye className="w-2.5 h-2.5" />
                                <span className="palette-mobile-label">Ver detalhes</span>
                              </button>
                              {isAdminUnlocked && <button
                                type="button"
                                onClick={event => {
                                  event.stopPropagation();
                                  onDeleteColorFromPalette(activePalette.id, c.index);
                                }}
                                className="p-0.5 text-zinc-400 hover:text-zinc-900 rounded cursor-pointer"
                                title="Excluir cor"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>}
                            </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // OVERVIEW LIST OF ALL PALETTES
  // -------------------------------------------------------------
  return (
    <div className="cartelas-view cartelas-overview h-full w-full flex flex-col min-h-0 animate-in fade-in duration-200 gap-1.5 sm:gap-2">
      {/* Filter Tabs, Density Toggle & Search */}
      <div className="cartelas-toolbar shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
        {/* Season buttons */}
        <div className="palette-season-tabs flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setFilterSeason('all')}
            className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
              filterSeason === 'all'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`} aria-pressed={(filterSeason === 'all')}
          >
            Todas ({palettes.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterSeason('summer')}
            className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
              filterSeason === 'summer'
                ? 'bg-black text-white shadow-xs'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900'
            }`} aria-pressed={(filterSeason === 'summer')}
          >
            <Sun className="w-3 h-3" />
            <span>Verão ({palettes.filter(p => p.season === 'summer').length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterSeason('winter')}
            className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
              filterSeason === 'winter'
                ? 'bg-black text-white shadow-xs'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900'
            }`} aria-pressed={(filterSeason === 'winter')}
          >
            <Snowflake className="w-3 h-3" />
            <span>Inverno ({palettes.filter(p => p.season === 'winter').length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="export-palette-collection-btn"
            disabled={!palettes.length}
            onClick={() => setShowPaletteDownload(true)}
            aria-haspopup="dialog"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-bold text-zinc-900 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Baixar todas as cartelas
          </button>
          <button
            type="button"
            onClick={isAdminUnlocked ? onOpenNewPaletteModal : onRequestAdminUnlock}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-900 transition hover:bg-zinc-100 dark:border-zinc-400/60 dark:bg-black/30 dark:text-zinc-200 cursor-pointer"
            title={isAdminUnlocked ? 'Criar nova cartela' : 'Libere a edição para criar uma cartela'}
          >
            {isAdminUnlocked ? <Plus className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            <span>Nova Cartela</span>
          </button>

          {/* Columns density selector: 6 Colunas (Padrão) vs 5 Colunas vs 4 Colunas */}
          <div className="palette-desktop-density flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-zinc-200/70 dark:border-zinc-700/70">
            <button
              type="button"
              onClick={() => setOverviewCols('6cols')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                overviewCols === '6cols'
                  ? 'bg-black text-white shadow-xs font-bold'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
              title="Até 6 colunas, adaptadas ao espaço disponível" aria-pressed={(overviewCols === '6cols')}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>6 Colunas</span>
            </button>
            <button
              type="button"
              onClick={() => setOverviewCols('5cols')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold hidden md:flex items-center gap-1.5 transition cursor-pointer ${
                overviewCols === '5cols'
                  ? 'bg-black text-white shadow-xs font-bold'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
              title="Até 5 colunas, adaptadas ao espaço disponível" aria-pressed={(overviewCols === '5cols')}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>5 Colunas</span>
            </button>
            <button
              type="button"
              onClick={() => setOverviewCols('4cols')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                overviewCols === '4cols'
                  ? 'bg-black text-white shadow-xs font-bold'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
              title="Até 4 colunas, adaptadas ao espaço disponível" aria-pressed={(overviewCols === '4cols')}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>4 Colunas</span>
            </button>
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-52">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              id="cartelas-search-input"
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar cartela, cor, referência ou HEX..."
              className="w-full pl-8 pr-2.5 py-1 text-xs bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-zinc-700 text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>
      </div>

      {showPaletteDownload && <PaletteDownloadDialog
        collection={[...palettes.filter(p => p.season === 'summer'), ...palettes.filter(p => p.season === 'winter')]}
        profileId={activePrinterId}
        profileName={activePrinterName}
        overrides={printerOverrides}
        onClose={() => setShowPaletteDownload(false)}
        onShowToast={onShowToast}
      />}

      {/* Cartelas Overview Area - Separated into two distinct boxes for Summer and Winter */}
      <div
        ref={overviewContainerRef}
        id="cartelas-demarcated-scroll-area"
        className="flex-1 min-h-0 w-full overflow-hidden flex flex-col gap-2 sm:gap-2.5"
      >
        {filteredPalettes.length === 0 ? (
          <div className="h-full w-full flex flex-col items-center justify-center text-center py-16 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <Sparkles className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              Nenhuma cartela encontrada com os filtros atuais.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterSeason('all');
                setSearchQuery('');
              }}
              className="mt-2 text-xs font-semibold text-zinc-900 hover:underline cursor-pointer"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <>
            {/* Caixa 1: Cartelas de Verão */}
            {(filterSeason === 'all' || filterSeason === 'summer') && summerPalettes.length > 0 && (
              <div className="palette-season-section flex-1 min-h-0 flex flex-col rounded-xl border border-zinc-300/90 dark:border-zinc-400/40 bg-white dark:bg-zinc-900 shadow-2xs overflow-hidden" style={{ flexGrow: Math.ceil(summerPalettes.length / overviewColsCount) }}>
                {/* Header Caixa Verão */}
                <div className="palette-season-heading flex items-center justify-between px-3 py-1 sm:py-1.5 shrink-0 bg-black text-white border-b border-black">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-md bg-black text-white flex items-center justify-center">
                      <Sun className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="font-extrabold text-xs sm:text-sm text-white tracking-tight">
                      Cartelas de Verão
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black text-white border border-white/40 leading-none">
                      {summerPalettes.length} {summerPalettes.length === 1 ? 'Cartela' : 'Cartelas'}
                    </span>
                  </div>
                  <span className="text-[10px] sm:text-xs font-bold text-white">
                    Primavera / Verão
                  </span>
                </div>

                {/* Grade da Caixa Verão */}
                <div
                  className="palette-overview-grid flex-1 min-h-0 p-1.5 sm:p-2 grid gap-1.5 sm:gap-2 overflow-hidden"
                  style={{
                    gridTemplateColumns: `repeat(${overviewColsCount}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${Math.max(1, Math.ceil(summerPalettes.length / overviewColsCount))}, minmax(min-content, 1fr))`,
                  }}
                >
                  {summerPalettes.map(palette => (
                    <a
                      key={palette.id}
                      href={getTabHref('cartelas', palette.id)}
                      onClick={event => { if (isAppNavigationClick(event)) { event.preventDefault(); onSelectPalette(palette.id); } }}
                      aria-label={`Abrir ${palette.title}`}
                      className="palette-overview-card bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-700 hover:shadow-md rounded-xl p-1.5 sm:p-2 transition-all flex flex-col justify-between group cursor-pointer h-full min-h-0 overflow-hidden"
                    >
                      {/* Header with Title and Season Badge */}
                      <div className="palette-overview-heading flex flex-col gap-1.5 shrink-0">
                          <h2
                            className="font-extrabold text-xs text-zinc-900 dark:text-zinc-100 group-hover:text-zinc-900 transition whitespace-normal break-words leading-snug"
                            title={palette.title}
                          >
                            {palette.title}
                          </h2>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-zinc-400 shrink-0 font-medium leading-none">
                            ({palette.items.length})
                          </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-xs bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200">
                            Verão
                          </span>
                          <span className="text-[10px] font-semibold text-zinc-900 dark:text-zinc-200 group-hover:translate-x-0.5 transition-transform flex items-center">
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                        </div>
                      </div>

                      <PalettePreview palette={palette} query={searchQuery.trim()} activePrinterId={activePrinterId} printerOverrides={printerOverrides} />

                      {/* Card Footer */}
                      <div className="flex items-center justify-between text-[9px] text-zinc-400 shrink-0 pt-1 border-t border-zinc-100 dark:border-zinc-800/70 leading-none">
                        <span className="truncate text-zinc-500 dark:text-zinc-400 font-medium">
                          Perfil: {activePrinterName}
                        </span>
                        <span className="text-zinc-900 dark:text-zinc-200 font-bold group-hover:underline flex items-center gap-0.5">
                          Abrir <ArrowRight className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Caixa 2: Cartelas de Inverno */}
            {(filterSeason === 'all' || filterSeason === 'winter') && winterPalettes.length > 0 && (
              <div className="palette-season-section flex-1 min-h-0 flex flex-col rounded-xl border border-zinc-300/90 dark:border-zinc-400/40 bg-white dark:bg-zinc-900 shadow-2xs overflow-hidden" style={{ flexGrow: Math.ceil(winterPalettes.length / overviewColsCount) }}>
                {/* Header Caixa Inverno */}
                <div className="palette-season-heading flex items-center justify-between px-3 py-1 sm:py-1.5 shrink-0 bg-black text-white border-b border-black">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-md bg-black text-white flex items-center justify-center">
                      <Snowflake className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="font-extrabold text-xs sm:text-sm text-white tracking-tight">
                      Cartelas de Inverno
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black text-white border border-white/40 leading-none">
                      {winterPalettes.length} {winterPalettes.length === 1 ? 'Cartela' : 'Cartelas'}
                    </span>
                  </div>
                  <span className="text-[10px] sm:text-xs font-bold text-white">
                    Outono / Inverno
                  </span>
                </div>

                {/* Grade da Caixa Inverno */}
                <div
                  className="palette-overview-grid flex-1 min-h-0 p-1.5 sm:p-2 grid gap-1.5 sm:gap-2 overflow-hidden"
                  style={{
                    gridTemplateColumns: `repeat(${overviewColsCount}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${Math.max(1, Math.ceil(winterPalettes.length / overviewColsCount))}, minmax(min-content, 1fr))`,
                  }}
                >
                  {winterPalettes.map(palette => (
                    <a
                      key={palette.id}
                      href={getTabHref('cartelas', palette.id)}
                      onClick={event => { if (isAppNavigationClick(event)) { event.preventDefault(); onSelectPalette(palette.id); } }}
                      aria-label={`Abrir ${palette.title}`}
                      className="palette-overview-card bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-700 hover:shadow-md rounded-xl p-1.5 sm:p-2 transition-all flex flex-col justify-between group cursor-pointer h-full min-h-0 overflow-hidden"
                    >
                      {/* Header with Title and Season Badge */}
                      <div className="palette-overview-heading flex flex-col gap-1.5 shrink-0">
                          <h2
                            className="font-extrabold text-xs text-zinc-900 dark:text-zinc-100 group-hover:text-zinc-900 transition whitespace-normal break-words leading-snug"
                            title={palette.title}
                          >
                            {palette.title}
                          </h2>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-zinc-400 shrink-0 font-medium leading-none">
                            ({palette.items.length})
                          </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-xs bg-zinc-100 text-zinc-900 dark:bg-black/60 dark:text-zinc-200">
                            Inverno
                          </span>
                          <span className="text-[10px] font-semibold text-zinc-900 dark:text-zinc-200 group-hover:translate-x-0.5 transition-transform flex items-center">
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                        </div>
                      </div>

                      <PalettePreview palette={palette} query={searchQuery.trim()} activePrinterId={activePrinterId} printerOverrides={printerOverrides} />

                      {/* Card Footer */}
                      <div className="flex items-center justify-between text-[9px] text-zinc-400 shrink-0 pt-1 border-t border-zinc-100 dark:border-zinc-800/70 leading-none">
                        <span className="truncate text-zinc-500 dark:text-zinc-400 font-medium">
                          Perfil: {activePrinterName}
                        </span>
                        <span className="text-zinc-900 dark:text-zinc-200 font-bold group-hover:underline flex items-center gap-0.5">
                          Abrir <ArrowRight className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
