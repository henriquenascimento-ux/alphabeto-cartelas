import React, { useState, useEffect, useMemo } from 'react';
import { Search, X, Layers, Hash, FolderKanban, ArrowRight } from 'lucide-react';
import { Palette, FichaState } from '../types';
import { comparePaletteRecency, getItemHex, getItemName, getItemReference, matchesCatalogSearch } from '../utils/colorUtils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  palettes: Palette[];
  fichas: FichaState[];
  printerOverrides: Record<string, string>;
  activePrinterId?: string;
  onOpenPalette: (id: string) => void;
  onOpenFicha: (ficha: FichaState) => void;
  onCopyHex: (hex: string) => void;
}

export const GlobalSearchModal: React.FC<Props> = ({
  isOpen,
  onClose,
  palettes,
  fichas,
  printerOverrides,
  activePrinterId = 'cores-digitais',
  onOpenPalette,
  onOpenFicha,
  onCopyHex,
}) => {
  const [query, setQuery] = useState('');

  // Keyboard shortcut Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return null;

    const matchedPalettes = palettes
      .filter(p => matchesCatalogSearch(p.title, q) || matchesCatalogSearch(p.seasonLabel, q))
      .sort((a, b) => comparePaletteRecency(a.title, b.title))
      .slice(0, 5);

    const matchedColors: {
      name: string;
      reference: string;
      hex: string;
      paletteTitle: string;
      paletteId: string;
    }[] = [];

    for (const p of palettes) {
      p.items.forEach((item, idx) => {
        const key = `${p.id}:${idx}`;
        const hex = getItemHex(item, activePrinterId, printerOverrides, key);
        const name = getItemName(item);
        const ref = getItemReference(item);
        if (matchesCatalogSearch(name, q) || matchesCatalogSearch(ref, q) || matchesCatalogSearch(hex, q)) {
          matchedColors.push({
            name,
            reference: ref,
            hex,
            paletteTitle: p.title,
            paletteId: p.id,
          });
        }
      });
    }

    const matchedFichas = fichas
      .filter(
        f =>
          matchesCatalogSearch(f.code || '', q) ||
          matchesCatalogSearch(f.jobLine || '', q) ||
          matchesCatalogSearch(f.designer || '', q) ||
          matchesCatalogSearch(f.fabric || '', q)
      )
      .slice(0, 5);

    return {
      palettes: matchedPalettes,
      colors: matchedColors.sort((a, b) => comparePaletteRecency(a.paletteTitle, b.paletteTitle)),
      fichas: matchedFichas,
      total: matchedPalettes.length + matchedColors.length + matchedFichas.length,
    };
  }, [query, palettes, fichas, printerOverrides, activePrinterId]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[min(80dvh,calc(100dvh-6rem))]"
        role="dialog"
        aria-modal="true"
      >
        {/* Search Input */}
        <div className="shrink-0 p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
          <Search className="w-5 h-5 text-zinc-900 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Pesquisar cor, referência Pantone, cartela ou ficha técnica..."
            autoFocus
            className="w-full text-sm bg-transparent border-none outline-hidden text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
          />
          <button
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4 home-search-scroll">
          {!results ? (
            <div className="text-center py-10 text-zinc-400 text-xs">
              Digite pelo menos uma letra para buscar em todo o catálogo oficial.
            </div>
          ) : results.total === 0 ? (
            <div className="text-center py-10 text-zinc-400 text-xs">
              Nenhum resultado encontrado para "{query}".
            </div>
          ) : (
            <>
              {/* Colors */}
              {results.colors.length > 0 && (
                <div>
                  <h4 className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider mb-2 flex items-center gap-1.5">
                    <Hash className="w-3 h-3" />
                    <span>Cores ({results.colors.length})</span>
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {results.colors.map((c, i) => (
                      <div
                        key={i}
                        onClick={() => {
                          onCopyHex(c.hex);
                          onClose();
                        }}
                        className="p-2 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl border border-zinc-200 dark:border-zinc-700/60 flex items-center gap-2 cursor-pointer hover:border-zinc-700 transition group"
                      >
                        <div
                          className="w-6 h-6 rounded-md border border-black/15 shadow-inner shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate group-hover:text-zinc-900">
                            {c.name}
                          </p>
                          <p className="text-[10px] font-mono text-zinc-500 truncate">
                            {c.reference}
                          </p>
                          <p className="text-[10px] leading-tight text-zinc-900 dark:text-zinc-200" title={c.paletteTitle}>
                            {c.paletteTitle}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Palettes */}
              {results.palettes.length > 0 && (
                <div>
                  <h4 className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider mb-2 flex items-center gap-1.5">
                    <Layers className="w-3 h-3" />
                    <span>Cartelas ({results.palettes.length})</span>
                  </h4>
                  <div className="space-y-1.5">
                    {results.palettes.map(p => (
                      <button
                        key={p.id}
                        onClick={() => {
                          onOpenPalette(p.id);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 transition text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            {p.title}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300">
                            {p.seasonLabel}
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Fichas */}
              {results.fichas.length > 0 && (
                <div>
                  <h4 className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider mb-2 flex items-center gap-1.5">
                    <FolderKanban className="w-3 h-3" />
                    <span>Fichas ({results.fichas.length})</span>
                  </h4>
                  <div className="space-y-1.5">
                    {results.fichas.map(f => (
                      <button
                        key={f.id}
                        onClick={() => {
                          onOpenFicha(f);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 transition text-left"
                      >
                        <div>
                          <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            Ref: {f.code || 'S/ REF'}
                          </span>
                          <span className="text-xs text-zinc-500 ml-2">
                            {f.designer ? `Por ${f.designer}` : ''} · {f.fabric || 'Geral'}
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
