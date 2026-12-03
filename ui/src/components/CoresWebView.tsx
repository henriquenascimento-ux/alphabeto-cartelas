import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Copy,
  Check,
  Filter,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Pipette,
} from 'lucide-react';
import { Palette } from '../types';
import { comparePaletteRecency, getItemHex, getItemRgb, getItemName, getItemReference } from '../utils/colorUtils';

interface Props {
  palettes: Palette[];
  printerOverrides: Record<string, string>;
  activePrinterName: string;
  activePrinterId?: string;
  onShowToast: (msg: string) => void;
  onOpenPaletteDetail?: (paletteId: string) => void;
}

export const CoresWebView: React.FC<Props> = ({
  palettes,
  printerOverrides,
  activePrinterName,
  activePrinterId = 'cores-digitais',
  onShowToast,
  onOpenPaletteDetail,
}) => {
  const [search, setSearch] = useState('');
  const [selectedPaletteFilter, setSelectedPaletteFilter] = useState<string>('all');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Flatten all colors from all palettes
  const allColors = useMemo(() => {
    const list: {
      name: string;
      reference: string;
      hex: string;
      rgb: { r: number; g: number; b: number };
      paletteTitle: string;
      paletteId: string;
      season: string;
      uniqueKey: string;
    }[] = [];

    palettes.forEach(p => {
      p.items.forEach((item, idx) => {
        const key = `${p.id}:${idx}`;
        const hex = getItemHex(item, activePrinterId, printerOverrides, key);
        const name = getItemName(item) || 'Sem Nome';
        const reference = getItemReference(item) || 'S/ REF';
        const rgb = getItemRgb(item, activePrinterId, printerOverrides, key);
        list.push({
          name,
          reference,
          hex,
          rgb,
          paletteTitle: p.title,
          paletteId: p.id,
          season: p.seasonLabel,
          uniqueKey: key,
        });
      });
    });

    return list.sort((a, b) => comparePaletteRecency(a.paletteTitle, b.paletteTitle));
  }, [palettes, printerOverrides, activePrinterId]);

  // Filter list
  const filteredColors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allColors.filter(item => {
      const matchPalette =
        selectedPaletteFilter === 'all' || item.paletteId === selectedPaletteFilter;
      if (!matchPalette) return false;

      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.reference.toLowerCase().includes(q) ||
        item.hex.toLowerCase().includes(q) ||
        item.paletteTitle.toLowerCase().includes(q)
      );
    });
  }, [allColors, search, selectedPaletteFilter]);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedPaletteFilter, pageSize]);

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(filteredColors.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredColors.length);
  const paginatedColors = useMemo(
    () => filteredColors.slice(startIndex, endIndex),
    [filteredColors, startIndex, endIndex]
  );

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      const field = document.createElement('textarea');
      field.value = hex;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      document.execCommand('copy');
      field.remove();
    }
    setCopiedHex(hex);
    onShowToast(`HEX ${hex} copiado!`);
    setTimeout(() => {
      setCopiedHex(null);
    }, 1800);
  };

  const handleEyedropper = async () => {
    const EyeDropperApi = (
      window as unknown as {
        EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
      }
    ).EyeDropper;
    if (!EyeDropperApi) {
      onShowToast('O conta-gotas da tela não está disponível neste navegador.');
      return;
    }
    try {
      const result = await new EyeDropperApi().open();
      await handleCopyHex(result.sRGBHex.toUpperCase());
    } catch {
      // The user cancelled the native eyedropper.
    }
  };

  const handleExportCsv = () => {
    const headers = ['Amostra_HEX', 'Nome', 'Referencia', 'Cartela', 'Estacao'];
    const rows = filteredColors.map(c => [
      c.hex,
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.reference.replace(/"/g, '""')}"`,
      `"${c.paletteTitle.replace(/"/g, '""')}"`,
      `"${c.season}"`,
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cores_web_alpha_cartelas_${activePrinterName.toLowerCase().replace(/\s+/g, '_')}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    onShowToast('CSV exportado com sucesso!');
  };

  // Generate visible page numbers for pagination
  const visiblePageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    const maxButtons = 5;

    if (totalPages <= maxButtons + 2) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);

      if (start > 2) pages.push('...');
      for (let i = start; i <= end; i++) pages.push(i);
      if (end < totalPages - 1) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  }, [currentPage, totalPages]);

  return (
    <div className="h-full flex flex-col overflow-hidden max-w-full w-full gap-2 animate-in fade-in duration-200">
      {/* Top Filter & Actions Bar - Sleek Single Row without Header */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
        {/* Search Field */}
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            id="cores-web-search-input"
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nome, referência, HEX ou cartela..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-0.5"
              title="Limpar busca"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Filter and Export Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleEyedropper}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-400 bg-zinc-50 dark:bg-black/40 hover:bg-zinc-100 dark:hover:bg-black/70 text-xs font-semibold text-zinc-900 dark:text-zinc-200 flex items-center gap-1.5 transition shrink-0"
            title="Capturar uma cor da tela e copiar o hexadecimal"
          >
            <Pipette className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Conta-gotas</span>
          </button>

          {/* Cartela Select Filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <select
              value={selectedPaletteFilter}
              onChange={e => setSelectedPaletteFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-zinc-700 text-zinc-800 dark:text-zinc-200 font-medium"
            >
              <option value="all">Todas as Cartelas ({allColors.length})</option>
              {[...palettes].sort((a, b) => comparePaletteRecency(a.title, b.title)).map(p => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.items.length})
                </option>
              ))}
            </select>
          </div>

          {/* Export CSV Button */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition shrink-0"
            title="Exportar dados filtrados para CSV"
          >
            <Download className="w-3.5 h-3.5 text-zinc-900 shrink-0" />
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Sub Info Row */}
      <div className="shrink-0 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 px-1">
        <span>
          Mostrando <strong>{filteredColors.length === 0 ? 0 : startIndex + 1}–{endIndex}</strong> de{' '}
          <strong>{filteredColors.length}</strong> cores
          {search && ` (de ${allColors.length} no catálogo)`}
        </span>
        <span className="italic hidden sm:inline text-zinc-400">
          Clique na amostra ou no HEX para copiar
        </span>
      </div>

      {/* Table & Pagination Box - Fits Screen without Page Scroll */}
      <div className="flex-1 min-h-0 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden flex flex-col">
        {/* Table Body */}
        <div className="flex-1 min-h-0 overflow-auto no-scrollbar">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="sticky top-0 z-10 bg-zinc-50/95 dark:bg-zinc-800/95 backdrop-blur-xs border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3 w-16 text-center">Amostra</th>
                <th className="py-2.5 px-3">Nome da Cor</th>
                <th className="py-2.5 px-3">Referência / Pantone</th>
                <th className="py-2.5 px-3">Hexadecimal</th>
                <th className="py-2.5 px-3">Cartela de Origem</th>
                <th className="py-2.5 px-3 text-center w-24">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {paginatedColors.map((c, idx) => {
                const isCopied = copiedHex === c.hex;
                return (
                  <tr
                    key={`${c.uniqueKey}-${idx}`}
                    className="hover:bg-zinc-50/40 dark:hover:bg-zinc-800/50 transition group"
                  >
                    {/* Amostra Circular */}
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleCopyHex(c.hex)}
                        title="Clique para copiar o HEX"
                        className="inline-block relative group/circle"
                      >
                        <div
                          className="w-6 h-6 rounded-full shadow-inner border border-black/15 transition-transform group-hover/circle:scale-110 cursor-pointer"
                          style={{ backgroundColor: c.hex }}
                        />
                      </button>
                    </td>

                    {/* Nome */}
                    <td className="py-2 px-3 font-bold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                      {c.name}
                    </td>

                    {/* Referência */}
                    <td className="py-2 px-3 font-mono font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[11px]">
                        {c.reference}
                      </span>
                    </td>

                    {/* Hexadecimal */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleCopyHex(c.hex)}
                        className="font-mono font-bold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 flex items-center gap-1.5 transition cursor-pointer text-xs"
                        title="Copiar HEX"
                      >
                        <span>{c.hex.toUpperCase()}</span>
                        {isCopied ? (
                          <span className="text-[10px] text-zinc-900 font-bold bg-zinc-50 dark:bg-black/50 px-1 py-0.5 rounded">
                            Copiado!
                          </span>
                        ) : (
                          <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-zinc-900" />
                        )}
                      </button>
                    </td>

                    {/* Cartela */}
                    <td className="py-2 px-3 text-zinc-600 dark:text-zinc-400 whitespace-nowrap truncate max-w-[200px]">
                      {onOpenPaletteDetail ? (
                        <button
                          type="button"
                          onClick={() => onOpenPaletteDetail(c.paletteId)}
                          className="hover:text-zinc-900 hover:underline font-medium text-left truncate block cursor-pointer"
                        >
                          {c.paletteTitle}
                        </button>
                      ) : (
                        <span className="truncate block">{c.paletteTitle}</span>
                      )}
                    </td>

                    {/* Action button */}
                    <td className="py-2 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleCopyHex(c.hex)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition flex items-center justify-center gap-1 mx-auto cursor-pointer ${
                          isCopied
                            ? 'bg-black text-white'
                            : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-black hover:text-white text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredColors.length === 0 && (
            <div className="text-center py-16 text-sm text-zinc-400">
              Nenhuma cor encontrada com os critérios pesquisados.
            </div>
          )}
        </div>

        {/* Pinned Bottom Pagination Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-zinc-50/90 dark:bg-zinc-800/80 border-t border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300">
          {/* Page size toggle */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Linhas:</span>
            <div className="flex items-center rounded-lg border border-zinc-200 dark:border-zinc-700 overflow-hidden bg-white dark:bg-zinc-800">
              {[10, 15, 20, 30].map(size => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setPageSize(size)}
                  className={`px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                    pageSize === size
                      ? 'bg-black text-white'
                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                  }`} aria-pressed={(pageSize === size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* Navigation controls */}
          <div className="flex items-center gap-1">
            {/* First Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
              title="Primeira página"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>

            {/* Prev Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
              title="Página anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {/* Page number buttons */}
            <div className="flex items-center gap-1 px-1">
              {visiblePageNumbers.map((pNum, i) =>
                typeof pNum === 'number' ? (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setCurrentPage(pNum)}
                    className={`min-w-[24px] h-6 px-1.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      currentPage === pNum
                        ? 'bg-black text-white'
                        : 'border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                    }`} aria-pressed={(currentPage === pNum)}
                  >
                    {pNum}
                  </button>
                ) : (
                  <span key={`ellipsis-${i}`} className="text-zinc-400 px-0.5 text-xs">
                    {pNum}
                  </span>
                )
              )}
            </div>

            {/* Next Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
              title="Próxima página"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            {/* Last Page */}
            <button
              type="button"
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
              className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
              title="Última página"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
