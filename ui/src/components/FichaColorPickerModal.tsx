import React, { useState, useMemo, useEffect, useRef } from 'react';
import { X, Search, Check } from 'lucide-react';
import { Palette, FichaColor } from '../types';
import { buildCatalogEntries } from '../utils/colorUtils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelectColor: (color: FichaColor) => void;
  palettes: Palette[];
  printerOverrides?: Record<string, string>;
  activePrinterId?: string;
  title?: string;
  nativeDialog?: boolean;
}

export const FichaColorPickerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSelectColor,
  palettes,
  printerOverrides = {},
  activePrinterId = 'cores-digitais',
  title = 'Selecionar Cor do Catálogo',
  nativeDialog = false,
}) => {
  const [search, setSearch] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!nativeDialog || !isOpen || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [nativeDialog, isOpen]);
  const closePicker = () => { if (nativeDialog) dialogRef.current?.close(); onClose(); };

  const catalog = useMemo(() => {
    return buildCatalogEntries(palettes, printerOverrides, activePrinterId);
  }, [palettes, printerOverrides, activePrinterId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog.slice(0, 100);
    return catalog
      .filter(
        c =>
          c.name.toLowerCase().includes(q) ||
          c.reference.toLowerCase().includes(q) ||
          c.hex.toLowerCase().includes(q) ||
          c.paletteTitle.toLowerCase().includes(q)
      )
      .slice(0, 80);
  }, [catalog, search]);

  if (!isOpen) return null;

  const contents = (
      <div
        className="w-full max-w-xl max-h-[85vh] flex flex-col bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 p-5 text-zinc-900 dark:text-zinc-100"
        role={nativeDialog ? undefined : 'dialog'}
        aria-modal={nativeDialog ? undefined : true}
        aria-label={nativeDialog ? undefined : title}
      >
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Escolha uma cor oficial do catálogo com Pantone correspondente
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar seletor de cores"
            onClick={closePicker}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Input */}
        <div className="pt-3 pb-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              id="catalog-color-search-input"
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nome, referência (ex: 13-3805) ou cartela..."
              autoFocus
              className="w-full pl-9 pr-4 py-2 text-sm bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-zinc-700"
            />
          </div>
        </div>

        {/* Results grid */}
        <div className="flex-1 overflow-y-auto min-h-[300px] max-h-[450px] p-1 space-y-1.5 custom-scrollbar">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-zinc-400 text-sm">
              Nenhuma cor encontrada com esse termo.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={`${item.reference}-${item.paletteTitle}-${idx}`}
                type="button"
                onClick={() => {
                  onSelectColor({
                    name: item.name,
                    reference: item.reference,
                    hex: item.hex,
                    paletteTitle: item.paletteTitle,
                    query: `${item.reference} · ${item.paletteTitle}`,
                  });
                  closePicker();
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 border border-transparent hover:border-zinc-300 dark:hover:border-zinc-700 transition text-left group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg shadow-xs border border-black/15 shrink-0"
                    style={{ backgroundColor: item.hex }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                        {item.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        {item.reference}
                      </span>
                    </div>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 block truncate">
                      {item.paletteTitle}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                    {item.hex.toUpperCase()}
                  </span>
                  <div className="w-6 h-6 rounded-full bg-zinc-100 dark:bg-black/60 text-zinc-900 dark:text-zinc-200 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
  );
  if (nativeDialog) return <dialog ref={dialogRef} id="ficha-color-picker-modal" aria-label={title}
    className="fluxo-color-dialog" onCancel={event => { event.preventDefault(); closePicker(); }}
    onClick={event => { if (event.target === event.currentTarget) closePicker(); }}>{contents}</dialog>;
  return <div id="ficha-color-picker-modal"
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    onClick={event => { if (event.target === event.currentTarget) closePicker(); }}>{contents}</div>;
};
