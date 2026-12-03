import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import {
  Search,
  X,
} from 'lucide-react';
import { Palette as PaletteType, FichaState, PrinterProfile } from '../types';
import { ActiveTab } from './SidebarNav';
import { attachRocketInteraction } from '../utils/rocketInteraction';
import { getHomeCompositionScale } from '../utils/homeLayout';
import { HomePaletteStack } from './HomePaletteStack';
import { SearchResultsPopover } from './SearchResultsPopover';
import { comparePaletteRecency, getItemHex, getItemName, getItemReference, matchesCatalogSearch } from '../utils/colorUtils';

interface Props {
  palettes: PaletteType[];
  fichas: FichaState[];
  activePrinter: PrinterProfile;
  printerOverrides: Record<string, string>;
  onNavigate: (tab: ActiveTab) => void;
  onOpenPaletteDetail: (paletteId: string) => void;
  onOpenFicha: (ficha: FichaState) => void;
  onShowToast: (msg: string) => void;
}

export const HomeView: React.FC<Props> = ({
  palettes,
  activePrinter,
  printerOverrides,
  onOpenPaletteDetail,
  onShowToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const searchFieldRef = useRef<HTMLDivElement>(null);
  const compositionRef = useRef<HTMLDivElement>(null);
  const [compositionScale, setCompositionScale] = useState(1);


  // Keep the established logo framing independent of the new card stack.
  useLayoutEffect(() => {
    const element = compositionRef.current;
    if (!element) return;
    const mobile = window.matchMedia('(max-width: 767px)');
    const update = () => setCompositionScale(getHomeCompositionScale(element.clientWidth, element.clientHeight, mobile.matches));
    update();
    const observer = new ResizeObserver(update);observer.observe(element);mobile.addEventListener('change', update);
    return () => { observer.disconnect();mobile.removeEventListener('change', update); };
  }, []);

  useEffect(() => {
    const root = compositionRef.current;
    const layer = root?.querySelector<HTMLElement>('.home-flight');
    const route = root?.querySelector<HTMLElement>('.home-rocket-flight');
    const rocket = root?.querySelector<HTMLElement>('.home-rocket-interaction');
    if (layer && route && rocket) return attachRocketInteraction(layer, route, rocket);
  }, []);

  // Live search across colors and palettes
  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return null;

    const matchedPalettes = palettes.filter(
      p =>
        matchesCatalogSearch(p.title, q) ||
        matchesCatalogSearch(p.seasonLabel || '', q) ||
        matchesCatalogSearch(p.season || '', q)
    );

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
        const hex = getItemHex(item, activePrinter?.id, printerOverrides, key);
        const name = getItemName(item);
        const ref = getItemReference(item);
        if (
          matchesCatalogSearch(name, q) ||
          matchesCatalogSearch(ref, q) ||
          matchesCatalogSearch(hex, q)
        ) {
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

    return {
      palettes: matchedPalettes.sort((a, b) => comparePaletteRecency(a.title, b.title)).slice(0, 4),
      colors: matchedColors.sort((a, b) => comparePaletteRecency(a.paletteTitle, b.paletteTitle)),
      totalMatches: matchedPalettes.length + matchedColors.length,
    };
  }, [searchQuery, palettes, printerOverrides, activePrinter]);

  const copyHex = (hex: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hex);
    onShowToast(`HEX ${hex} copiado com sucesso!`);
  };

  return (
    <div ref={compositionRef} style={{ '--home-composition-scale': compositionScale } as React.CSSProperties} className="home-view relative min-h-full w-full flex flex-col justify-center items-center pt-6 sm:pt-8 lg:pt-10 pb-16 sm:pb-20">
      <p className="home-mobile-credit">
        <span>DESENVOLVIDO POR</span>
        <strong>HENRIQUE DESIGN</strong>
      </p>
      <div className="home-flight" aria-hidden="true">
        <div className="home-rocket-flight">
          <div className="home-rocket-interaction">
            <img
              src="/assets/alphabeto-home-vetorinho-rocket.png"
              alt=""
              draggable={false}
              className="home-rocket-image select-none"
            />
          </div>
        </div>
      </div>
      {/* Main Foreground Content */}
      <div className="home-foreground relative z-10 max-w-6xl lg:max-w-7xl xl:max-w-[1360px] mx-auto w-full px-4 sm:px-6 lg:px-8 my-auto flex flex-col items-center">
        {/* Logo da tela inicial */}
        <div className="home-logo-slot my-2.5 sm:my-3.5 flex h-20 sm:h-24 md:h-28 items-center justify-center">
          <img
            src="/assets/alphabeto-home-yarn-logo.png"
            alt="Alphabeto"
            className="home-logo-image h-full w-auto object-contain select-none drop-shadow-xs"
          />
        </div>

        {/* Barra Central de Pesquisa (Pílula Larga) */}
        <div ref={searchFieldRef} className="home-search relative w-full max-w-2xl lg:max-w-3xl mt-4">
          <div className="home-search-field flex items-center gap-3 px-4 py-3 sm:py-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-700 shadow-sm hover:border-zinc-700 focus-within:border-zinc-700 focus-within:ring-2 focus-within:ring-zinc-700/20 transition group">
            <Search className="w-4 h-4 text-zinc-400 group-focus-within:text-zinc-900 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Pesquise por cor (Lilás), Pantone (13-3805), código de estampa ou..."
              className="w-full bg-transparent text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-0.5 shrink-0 transition cursor-pointer"
                title="Limpar pesquisa"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Dropdown de Resultados da Pesquisa ao Digitar */}
          {searchQuery.trim() && searchResults && (
            <SearchResultsPopover anchorRef={searchFieldRef} onClose={() => setSearchQuery('')}>
              <div className="shrink-0 flex items-center justify-between text-xs font-bold text-zinc-700 dark:text-zinc-300 pb-1 border-b border-zinc-100 dark:border-zinc-800">
                <span>Resultados da busca ({searchResults.totalMatches})</span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-zinc-900 hover:underline font-normal text-[11px]"
                >
                  Fechar
                </button>
              </div>

              <div tabIndex={0} aria-label="Lista de cores e cartelas. Role para ver todos os resultados." className="flex-1 min-h-0 mt-3 overflow-y-auto overscroll-contain home-search-scroll pb-1">
                {searchResults.totalMatches === 0 ? (
                  <p className="text-xs text-zinc-400 py-3 text-center">
                    Nenhuma cor ou cartela encontrada para "{searchQuery}".
                  </p>
                ) : (
                  <div className="space-y-3">
                    {searchResults.palettes.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          Cartelas
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {searchResults.palettes.map(p => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => onOpenPaletteDetail(p.id)}
                              className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-left transition"
                            >
                              <span className="block text-xs font-bold text-zinc-800 dark:text-zinc-200 truncate">
                                {p.title}
                              </span>
                              <span className="text-[10px] text-zinc-400">
                                {p.items.length} cores
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {searchResults.colors.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          Cores (Clique para copiar HEX)
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                          {searchResults.colors.map((c, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={e => copyHex(c.hex, e)}
                              title={`Copiar ${c.hex}`}
                              className="text-left p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-700 focus-visible:outline-2 focus-visible:outline-black bg-zinc-50 dark:bg-zinc-800/50 cursor-pointer transition flex flex-col gap-1 group"
                            >
                              <div
                                className="w-full h-8 rounded-lg border border-black/10 shadow-2xs group-hover:scale-102 transition-transform"
                                style={{ backgroundColor: c.hex }}
                              />
                              <p className="text-[10px] font-bold text-zinc-800 dark:text-zinc-200 truncate">
                                {c.name}
                              </p>
                              <p className="text-[9px] font-mono text-zinc-400 truncate">
                                {c.reference}
                              </p>
                              <p className="text-[10px] leading-tight text-zinc-900 dark:text-zinc-200" title={c.paletteTitle}>
                                {c.paletteTitle}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </SearchResultsPopover>
          )}
        </div>

      </div>
        <div className="home-carousel-section home-orbit-region w-full">
          <HomePaletteStack compositionScale={compositionScale} palettes={palettes} activePrinter={activePrinter} printerOverrides={printerOverrides} onOpenPaletteDetail={onOpenPaletteDetail}/>
        </div>
    </div>
  );
};
