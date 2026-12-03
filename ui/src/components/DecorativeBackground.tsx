import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Maximize2,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  Sliders,
  Power,
  Eye,
  EyeOff,
  Upload,
} from 'lucide-react';
import { CustomDecorItem } from '../types';
import { DEFAULT_DECOR_ITEMS, OFFICIAL_CATALOG, DecorCatalogEntry } from '../data/decorCatalog';
import { DecorEditorPanel } from './DecorEditorPanel';

export { DEFAULT_DECOR_ITEMS };

const STORAGE_KEY = 'alphabeto_custom_decor_elements_v1';
const BG_ENABLED_KEY = 'alphabeto_custom_decor_enabled_v1';
const DECOR_ASSET_VERSION = 'originais-20260908';
const OFFICIAL_FILENAMES = new Set(OFFICIAL_CATALOG.map(item => item.filename));

interface Props {
  onOpenUploadModal?: () => void;
  isAdmin?: boolean;
  onShowToast?: (msg: string) => void;
}

export const DecorativeBackground: React.FC<Props> = ({
  onOpenUploadModal,
  isAdmin = false,
  onShowToast,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<CustomDecorItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_DECOR_ITEMS;
  });

  const [isBackgroundEnabled, setIsBackgroundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(BG_ENABLED_KEY);
      if (saved !== null) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return true;
  });

  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [failedSources, setFailedSources] = useState<Record<string, number>>({});

  // Dragging & Resizing tracking refs
  const dragRef = useRef<{
    active: boolean;
    itemId: string;
    startX: number;
    startY: number;
    startItemX: number;
    startItemY: number;
  } | null>(null);

  const resizeRef = useRef<{
    active: boolean;
    itemId: string;
    startX: number;
    startWidth: number;
  } | null>(null);

  // Sync the decorative layout between all computers.
  useEffect(() => {
    const fetchServerLayout = async () => {
      if (isEditMode) return;
      try {
        const [layoutResponse, statusResponse] = await Promise.all([
          fetch('/api/decor/layout', { cache: 'no-store' }),
          fetch('/api/decor/status', { cache: 'no-store' }),
        ]);
        const layoutData = layoutResponse.ok ? await layoutResponse.json() : null;
        const statusData = statusResponse.ok ? await statusResponse.json() : null;
        const uploadedAssets: Record<string, string> =
          statusData?.ok && statusData.assets && typeof statusData.assets === 'object'
            ? statusData.assets
            : {};

        setItems(current => {
          const baseItems = layoutData?.ok && Array.isArray(layoutData.layout)
            ? layoutData.layout
            : current;
          const hydratedItems = baseItems.map((item: CustomDecorItem) => ({
            ...item,
            src: OFFICIAL_FILENAMES.has(item.filename)
              ? undefined
              : item.src || uploadedAssets[item.filename] || undefined,
          }));
          localStorage.setItem(STORAGE_KEY, JSON.stringify(hydratedItems));
          return hydratedItems;
        });

        if (layoutData?.ok && typeof layoutData.enabled === 'boolean') {
          setIsBackgroundEnabled(layoutData.enabled);
          localStorage.setItem(BG_ENABLED_KEY, JSON.stringify(layoutData.enabled));
        }
      } catch {
        // use local
      }
    };
    fetchServerLayout();
    const interval = window.setInterval(fetchServerLayout, 15000);
    return () => window.clearInterval(interval);
  }, [isEditMode]);

  // Save to localStorage & server
  const saveLayout = async (newItems: CustomDecorItem[], enabled = isBackgroundEnabled) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newItems));
      const response = await fetch('/api/decor/layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ layout: newItems, enabled }),
      });
      if (!response.ok) throw new Error('layout_save_failed');
    } catch {
      if (onShowToast) onShowToast('Não foi possível sincronizar o background. Libere a edição e tente novamente.');
    }
  };

  const handleToggleBackground = (enabled?: boolean) => {
    setIsBackgroundEnabled(prev => {
      const nextVal = enabled !== undefined ? enabled : !prev;
      localStorage.setItem(BG_ENABLED_KEY, JSON.stringify(nextVal));
      saveLayout(items, nextVal);
      if (onShowToast) {
        onShowToast(nextVal ? 'Background ilustrado ativado!' : 'Background ilustrado desativado (fundo limpo).');
      }
      return nextVal;
    });
  };

  const handleClearAllItems = () => {
    if (items.length === 0) return;
    if (!window.confirm('Deseja realmente limpar e remover todos os elementos do background?')) {
      return;
    }
    setItems([]);
    setSelectedId(null);
    saveLayout([]);
    if (onShowToast) onShowToast('Todos os elementos foram removidos do background.');
  };

  const handleReloadCatalogAll = () => {
    const newItems: CustomDecorItem[] = OFFICIAL_CATALOG.map((entry, idx) => {
      const cols = 4;
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const x = 5 + col * 24 + (row % 2 === 1 ? 3 : 0);
      const y = 8 + row * 22;
      return {
        id: `decor-cat-${idx}-${entry.filename.replace(/\./g, '-')}`,
        name: entry.name,
        filename: entry.filename,
        alt: `${entry.label} Alphabeto`,
        xPercent: Math.min(90, Math.max(2, x)),
        yPercent: Math.min(85, Math.max(2, y)),
        widthPx: entry.defaultWidth || 120,
        rotationDeg: 0,
        opacity: 1,
        visible: true,
      };
    });
    setItems(newItems);
    setSelectedId(newItems[0]?.id || null);
    setIsBackgroundEnabled(true);
    localStorage.setItem(BG_ENABLED_KEY, JSON.stringify(true));
    saveLayout(newItems);
    if (onShowToast) onShowToast('Todas as 16 ilustrações do catálogo foram recarregadas na tela!');
  };

  const handleUploadNewElement = async (file: File) => {
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        const res = await fetch('/api/decor/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            fileData: base64,
          }),
        });
        const data = await res.json();
        if (data.ok) {
          const newItem: CustomDecorItem = {
            id: `decor-upload-${Date.now()}`,
            name: file.name.replace(/\.[^/.]+$/, '').toUpperCase(),
            filename: data.filename || file.name,
            src: data.url || '',
            alt: file.name,
            xPercent: 45,
            yPercent: 35,
            widthPx: 140,
            rotationDeg: 0,
            opacity: 1,
            visible: true,
          };
          const next = [...items, newItem];
          setItems(next);
          setSelectedId(newItem.id);
          setIsBackgroundEnabled(true);
          localStorage.setItem(BG_ENABLED_KEY, JSON.stringify(true));
          saveLayout(next);
          if (onShowToast) onShowToast(`Nova figura "${file.name}" carregada e adicionada com sucesso!`);
        } else {
          if (onShowToast) onShowToast('Erro ao carregar: ' + (data.message || 'falha no upload'));
        }
      };
      reader.readAsDataURL(file);
    } catch {
      if (onShowToast) onShowToast('Erro ao ler arquivo.');
    }
  };

  const handleUpdateItem = (id: string, updates: Partial<CustomDecorItem>) => {
    setItems(prev => {
      const next = prev.map(item => (item.id === id ? { ...item, ...updates } : item));
      saveLayout(next);
      return next;
    });
  };

  const handleAddItem = (entry: DecorCatalogEntry) => {
    const newItem: CustomDecorItem = {
      id: `decor-${Date.now()}-${entry.name.toLowerCase().replace(/\s+/g, '-')}`,
      name: entry.name,
      filename: entry.filename,
      alt: `${entry.label} Alphabeto`,
      xPercent: 40 + Math.random() * 20,
      yPercent: 20 + Math.random() * 25,
      widthPx: entry.defaultWidth || 130,
      rotationDeg: Math.round((Math.random() - 0.5) * 10),
      opacity: 1,
      visible: true,
    };
    const next = [...items, newItem];
    setItems(next);
    setSelectedId(newItem.id);
    saveLayout(next);
    if (onShowToast) onShowToast(`Figura "${entry.name}" adicionada ao background!`);
  };

  const handleRemoveItem = (id: string) => {
    const next = items.filter(i => i.id !== id);
    setItems(next);
    if (selectedId === id) setSelectedId(next[0]?.id || null);
    saveLayout(next);
    if (onShowToast) onShowToast('Elemento removido do background.');
  };

  const handleDuplicateItem = (id: string) => {
    const item = items.find(i => i.id === id);
    if (!item) return;
    const duplicated: CustomDecorItem = {
      ...item,
      id: `decor-${Date.now()}-dup`,
      xPercent: Math.min(90, item.xPercent + 4),
      yPercent: Math.min(90, item.yPercent + 4),
    };
    const next = [...items, duplicated];
    setItems(next);
    setSelectedId(duplicated.id);
    saveLayout(next);
    if (onShowToast) onShowToast(`"${item.name}" duplicado!`);
  };

  const handleResetDefaults = async () => {
    if (!window.confirm('Deseja restaurar as 4 figuras e posições originais do background?')) {
      return;
    }
    setItems(DEFAULT_DECOR_ITEMS);
    setSelectedId(DEFAULT_DECOR_ITEMS[0]?.id || null);
    saveLayout(DEFAULT_DECOR_ITEMS);
    if (onShowToast) onShowToast('Background restaurado para o padrão original!');
  };

  const handleExplicitSave = () => {
    saveLayout(items);
    if (onShowToast) onShowToast('Posições e tamanhos do background salvos com sucesso!');
  };

  // Image source error fallback
  const handleImageError = (id: string, currentSrc: string) => {
    console.warn(`[DecorativeBackground] Erro ao carregar imagem: ${currentSrc}`);
    setFailedSources(prev => ({
      ...prev,
      [id]: (prev[id] || 0) + 1,
    }));
  };

  // Global mousemove / mouseup for canvas drag & resize
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isEditMode) return;

      // Handle direct item drag
      if (dragRef.current && dragRef.current.active) {
        const { itemId, startX, startY, startItemX, startItemY } = dragRef.current;
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const deltaX = e.clientX - startX;
        const deltaY = e.clientY - startY;

        const deltaXPercent = (deltaX / rect.width) * 100;
        const deltaYPercent = (deltaY / rect.height) * 100;

        const newX = Math.max(0, Math.min(95, startItemX + deltaXPercent));
        const newY = Math.max(0, Math.min(95, startItemY + deltaYPercent));

        setItems(prev =>
          prev.map(i => (i.id === itemId ? { ...i, xPercent: newX, yPercent: newY } : i))
        );
      }

      // Handle corner resize
      if (resizeRef.current && resizeRef.current.active) {
        const { itemId, startX, startWidth } = resizeRef.current;
        const deltaX = e.clientX - startX;
        const newWidth = Math.max(40, Math.min(480, startWidth + deltaX));

        setItems(prev =>
          prev.map(i => (i.id === itemId ? { ...i, widthPx: newWidth } : i))
        );
      }
    };

    const handleMouseUp = () => {
      if (dragRef.current?.active || resizeRef.current?.active) {
        dragRef.current = null;
        resizeRef.current = null;
        // save latest state to storage
        setItems(latest => {
          saveLayout(latest);
          return latest;
        });
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isEditMode]);

  return (
    <>
      {/* Top Banner when in Edit Mode */}
      {isEditMode && (
        <div className="fixed top-16 left-0 right-0 z-40 bg-orange-600 text-white px-4 py-2 shadow-md flex items-center justify-between animate-fadeIn text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-medium">
            <Sparkles className="w-4 h-4 animate-spin text-amber-200" />
            <span>
              <strong>Modo Edição de Background Ativo:</strong> Clique e arraste qualquer ilustração na tela para reposicionar, ou redimensione pelo canto inferior direito.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-2.5 py-1 rounded-lg bg-orange-700 hover:bg-orange-800 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
              title="Restaurar posições originais"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Padrão</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleExplicitSave();
                setIsEditMode(false);
              }}
              className="px-3 py-1 rounded-lg bg-white text-orange-600 hover:bg-orange-50 text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer transition"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Concluir Edição</span>
            </button>
          </div>
        </div>
      )}

      {/* Decorative Elements Container */}
      <div
        ref={containerRef}
        id="alphabeto-decorative-background"
        aria-hidden={!isEditMode && !isBackgroundEnabled}
        className={`absolute inset-0 w-full h-full overflow-hidden select-none z-0 transition-opacity duration-300 ${
          !isBackgroundEnabled && !isEditMode
            ? 'opacity-0 pointer-events-none'
            : isEditMode
            ? 'pointer-events-auto bg-orange-500/5'
            : 'pointer-events-none opacity-100'
        }`}
      >
        {items.map(item => {
          if (item.visible === false && !isEditMode) return null;

          const failCount = failedSources[item.id] || 0;
          if (failCount >= 1) return null;

          const isSelected = isEditMode && item.id === selectedId;

          const srcUrl = OFFICIAL_FILENAMES.has(item.filename)
            ? `/assets/decor/${encodeURIComponent(item.filename)}?v=${DECOR_ASSET_VERSION}`
            : item.src || `/assets/decor/${encodeURIComponent(item.filename)}`;

          const transformStr = [
            `rotate(${item.rotationDeg || 0}deg)`,
            item.isFlipped ? 'scaleX(-1)' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={item.id}
              onClick={e => {
                if (isEditMode) {
                  e.stopPropagation();
                  setSelectedId(item.id);
                }
              }}
              onMouseDown={e => {
                if (!isEditMode) return;
                // prevent dragging if clicking the resize handle or control buttons
                if ((e.target as HTMLElement).closest('.decor-no-drag')) return;
                e.preventDefault();
                setSelectedId(item.id);
                dragRef.current = {
                  active: true,
                  itemId: item.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  startItemX: item.xPercent,
                  startItemY: item.yPercent,
                };
              }}
              className={`absolute transition-transform ${
                isEditMode
                  ? 'cursor-grab active:cursor-grabbing pointer-events-auto'
                  : 'pointer-events-none'
              } ${isSelected ? 'z-30' : 'z-10'}`}
              style={{
                left: `${item.xPercent}%`,
                top: `${item.yPercent}%`,
                width: `${item.widthPx}px`,
                height: 'auto',
                transform: transformStr || 'none',
                opacity: item.visible === false ? 0.35 : item.opacity || 1,
                filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.06))',
              }}
            >
              {/* Selected Element Bounding Box & Handles */}
              {isSelected && (
                <div className="absolute -inset-2 border-2 border-orange-500 border-dashed rounded-xl bg-orange-500/10 pointer-events-none">
                  {/* Title & Coordinates Badge */}
                  <div className="absolute -top-7 left-0 px-2 py-0.5 rounded-md bg-orange-600 text-white text-[10px] font-bold font-mono tracking-wider shadow-sm flex items-center gap-1.5 whitespace-nowrap select-none decor-no-drag pointer-events-auto">
                    <span>{item.name}</span>
                    <span className="opacity-80">
                      {Math.round(item.xPercent)}%, {Math.round(item.yPercent)}% · {Math.round(item.widthPx)}px
                    </span>
                  </div>

                  {/* Top-Right Quick Action Icons */}
                  <div className="absolute -top-7 right-0 flex items-center gap-1 decor-no-drag pointer-events-auto">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        handleDuplicateItem(item.id);
                      }}
                      className="p-1 rounded bg-white text-zinc-700 hover:text-orange-600 shadow-sm text-[10px] border border-zinc-200 transition"
                      title="Duplicar"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        handleRemoveItem(item.id);
                      }}
                      className="p-1 rounded bg-white text-red-600 hover:bg-red-50 shadow-sm text-[10px] border border-zinc-200 transition"
                      title="Remover"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Bottom-Right Corner Resize Handle */}
                  <div
                    onMouseDown={e => {
                      e.stopPropagation();
                      e.preventDefault();
                      resizeRef.current = {
                        active: true,
                        itemId: item.id,
                        startX: e.clientX,
                        startWidth: item.widthPx,
                      };
                    }}
                    className="decor-no-drag pointer-events-auto absolute -bottom-2 -right-2 w-6 h-6 rounded-full bg-orange-600 text-white shadow-md flex items-center justify-center cursor-se-resize hover:scale-115 active:scale-95 transition"
                    title="Arraste para redimensionar o tamanho"
                  >
                    <Maximize2 className="w-3 h-3 rotate-90" />
                  </div>
                </div>
              )}

              <img
                src={srcUrl}
                alt={item.alt}
                loading="eager"
                referrerPolicy="no-referrer"
                className="w-full h-auto object-contain select-none"
                style={{
                  display: 'block',
                  maxWidth: '100%',
                  height: 'auto',
                  pointerEvents: 'none',
                }}
                onError={() => handleImageError(item.id, srcUrl)}
              />
            </div>
          );
        })}
      </div>

      {/* Floating Button / Toggle Centered at the Bottom Base of the Page */}
      <div className="fixed bottom-3 sm:bottom-4 md:bottom-5 left-1/2 md:left-[calc(50%+8rem)] -translate-x-1/2 z-40 pointer-events-auto flex items-center justify-center gap-2">
        {isEditMode ? (
          <button
            type="button"
            onClick={() => {
              handleExplicitSave();
              setIsEditMode(false);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold shadow-xl border border-zinc-700 transition active:scale-95 cursor-pointer"
          >
            <Check className="w-4 h-4 text-emerald-400" />
            <span>Concluir Edição</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md shadow-lg border border-zinc-200 dark:border-zinc-800">
            {/* Quick Toggle On/Off */}
            <button
              type="button"
              id="quick-toggle-bg-btn"
              onClick={() => handleToggleBackground()}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer flex items-center gap-1.5 ${
                isBackgroundEnabled
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 hover:bg-emerald-100'
                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400 hover:bg-zinc-200'
              }`}
              title={isBackgroundEnabled ? 'Desligar Background Ilustrado' : 'Ligar Background Ilustrado'}
            >
              <Power className={`w-3.5 h-3.5 ${isBackgroundEnabled ? 'text-emerald-600' : 'text-zinc-400'}`} />
              <span className="text-[11px] hidden sm:inline">
                {isBackgroundEnabled ? 'Ligado' : 'Desligado'}
              </span>
            </button>

            {/* Quick Upload PNGs button if modal callback is present */}
            {onOpenUploadModal && (
              <button
                type="button"
                onClick={onOpenUploadModal}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 transition active:scale-95 cursor-pointer flex items-center gap-1.5"
                title="Carregar ou atualizar os arquivos PNG originais"
              >
                <Upload className="w-3.5 h-3.5 text-amber-600" />
                <span className="text-[11px] hidden md:inline">PNGs</span>
              </button>
            )}

            {/* Open Editor Button */}
            <button
              type="button"
              id="background-alphabeto-btn"
              onClick={() => {
                setIsBackgroundEnabled(true);
                setIsEditMode(true);
                if (items.length > 0) {
                  setSelectedId(items[0].id);
                }
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer group"
              title="Editar tamanho, posições, limpar ou adicionar figuras"
            >
              <Sparkles className="w-3.5 h-3.5 group-hover:rotate-12 transition-transform" />
              <span>Background</span>
              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-orange-600/70 text-[10px] uppercase font-bold tracking-wider">
                Editar
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Editor Inspector Panel */}
      <DecorEditorPanel
        isOpen={isEditMode}
        onClose={() => {
          handleExplicitSave();
          setIsEditMode(false);
        }}
        items={items}
        selectedId={selectedId}
        onSelectItem={setSelectedId}
        onUpdateItem={handleUpdateItem}
        onAddItem={handleAddItem}
        onRemoveItem={handleRemoveItem}
        onDuplicateItem={handleDuplicateItem}
        onResetDefaults={handleResetDefaults}
        onSave={handleExplicitSave}
        isBackgroundEnabled={isBackgroundEnabled}
        onToggleBackground={() => handleToggleBackground()}
        onClearAllItems={handleClearAllItems}
        onReloadCatalogAll={handleReloadCatalogAll}
        onUploadNewElement={handleUploadNewElement}
        onOpenUploadModal={onOpenUploadModal}
      />
    </>
  );
};
