import React, { useState, useRef } from 'react';
import {
  X,
  RotateCcw,
  Save,
  Plus,
  Trash2,
  Copy,
  FlipHorizontal,
  Eye,
  EyeOff,
  Move,
  Maximize2,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronUp,
  Upload,
  RefreshCw,
  Power,
  Eraser,
} from 'lucide-react';
import { CustomDecorItem } from '../types';
import { OFFICIAL_CATALOG, DecorCatalogEntry } from '../data/decorCatalog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  items: CustomDecorItem[];
  selectedId: string | null;
  onSelectItem: (id: string) => void;
  onUpdateItem: (id: string, updates: Partial<CustomDecorItem>) => void;
  onAddItem: (catalogEntry: DecorCatalogEntry) => void;
  onRemoveItem: (id: string) => void;
  onDuplicateItem: (id: string) => void;
  onResetDefaults: () => void;
  onSave: () => void;
  isBackgroundEnabled: boolean;
  onToggleBackground: () => void;
  onClearAllItems: () => void;
  onReloadCatalogAll: () => void;
  onUploadNewElement: (file: File) => void;
  onOpenUploadModal?: () => void;
}

export const DecorEditorPanel: React.FC<Props> = ({
  isOpen,
  onClose,
  items,
  selectedId,
  onSelectItem,
  onUpdateItem,
  onAddItem,
  onRemoveItem,
  onDuplicateItem,
  onResetDefaults,
  onSave,
  isBackgroundEnabled,
  onToggleBackground,
  onClearAllItems,
  onReloadCatalogAll,
  onUploadNewElement,
  onOpenUploadModal,
}) => {
  const [showCatalog, setShowCatalog] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const selectedItem = items.find(i => i.id === selectedId) || items[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onUploadNewElement(files[0]);
    }
    // reset input so the same file can be selected again
    e.target.value = '';
  };

  return (
    <div
      id="decor-editor-panel-container"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[480px] max-w-[calc(100vw-2rem)] z-[60] bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden text-zinc-900 dark:text-zinc-100 transition-all duration-300 animate-in fade-in slide-in-from-bottom-3"
      style={{ maxHeight: isMinimized ? '56px' : '92vh' }}
    >
      {/* Hidden file input for direct uploading */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/svg+xml,image/png,image/jpeg,image/webp"
        className="hidden"
      />

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-zinc-50 dark:bg-zinc-800/80 border-b border-zinc-200 dark:border-zinc-800 select-none">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100 leading-none">
              Editar Elementos do Background
            </h3>
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
              Ligue/desligue, adicione ou reposicione ilustrações
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 transition cursor-pointer"
            title={isMinimized ? 'Expandir painel' : 'Minimizar painel'}
          >
            {isMinimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 transition cursor-pointer"
            title="Fechar editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
          {/* 1. LIGAR / DESLIGAR O BACKGROUND INTEIRO */}
          <div className="p-3 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-zinc-800/80 dark:to-zinc-800/40 rounded-xl border border-orange-200/80 dark:border-zinc-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                  isBackgroundEnabled
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'bg-zinc-300 dark:bg-zinc-700 text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Power className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-xs text-zinc-900 dark:text-zinc-100 block leading-tight">
                  Background Ilustrado
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  {isBackgroundEnabled ? 'Ilustrações visíveis na tela' : 'Desligado (tela limpa)'}
                </span>
              </div>
            </div>

            <button
              type="button"
              id="btn-toggle-background"
              onClick={onToggleBackground}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs ${
                isBackgroundEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-zinc-700 dark:text-zinc-200'
              }`}
            >
              {isBackgroundEnabled ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Ligado</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Desligado</span>
                </>
              )}
            </button>
          </div>

          {/* 2. BARRA DE AÇÕES RÁPIDAS: CARREGAR NOVO, LIMPAR TODOS, RECARREGAR */}
          <div className="grid grid-cols-3 gap-2">
            {/* Upload Novo Elemento */}
            <button
              type="button"
              id="btn-upload-new-decor"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-2 rounded-xl bg-orange-50 dark:bg-orange-950/30 hover:bg-orange-100 dark:hover:bg-orange-900/40 border border-orange-200 dark:border-orange-800/60 text-orange-700 dark:text-orange-300 text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer"
              title="Carregar imagem/SVG do seu computador"
            >
              <Upload className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
              <span>+ Carregar Figura</span>
            </button>

            {/* Recarregar Todos do Catálogo */}
            <button
              type="button"
              id="btn-reload-all-catalog"
              onClick={onReloadCatalogAll}
              className="px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition cursor-pointer"
              title="Carregar todas as 16 ilustrações oficiais do catálogo na tela"
            >
              <RefreshCw className="w-3.5 h-3.5 text-indigo-500" />
              <span>Recarregar Todas</span>
            </button>

            {/* Limpar Todos os Elementos */}
            <button
              type="button"
              id="btn-clear-all-decor"
              onClick={onClearAllItems}
              disabled={items.length === 0}
              className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                items.length === 0
                  ? 'opacity-40 cursor-not-allowed border-zinc-200 dark:border-zinc-800 text-zinc-400'
                  : 'bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300'
              }`}
              title="Remover todos os elementos ativos da tela"
            >
              <Eraser className="w-3.5 h-3.5 text-red-500" />
              <span>Limpar Todos</span>
            </button>
          </div>

          {/* Active elements list showing ALL active items */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span>ELEMENTOS ATIVOS ({items.length})</span>
                <span className="text-[10px] font-normal text-zinc-400">
                  {items.length === 0 ? '· nenhum elemento na tela' : '· clique para selecionar'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowCatalog(!showCatalog)}
                className="text-orange-500 hover:text-orange-600 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showCatalog ? 'Ocultar catálogo' : '+ Adicionar figura'}</span>
              </button>
            </div>

            {items.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center space-y-2 bg-zinc-50/50 dark:bg-zinc-800/30">
                <p className="text-zinc-500 dark:text-zinc-400 text-xs">
                  A tela está limpa sem nenhum elemento no momento.
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCatalog(true)}
                    className="px-3 py-1.5 rounded-lg bg-orange-500 text-white text-xs font-bold hover:bg-orange-600 transition cursor-pointer"
                  >
                    + Escolher Figura do Catálogo
                  </button>
                  <button
                    type="button"
                    onClick={onResetDefaults}
                    className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    Restaurar Padrão
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-zinc-50/80 dark:bg-zinc-800/50 rounded-xl border border-zinc-200/80 dark:border-zinc-700/60">
                {items.map(item => {
                  const isSelected = item.id === selectedId;
                  const isHidden = item.visible === false;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectItem(item.id);
                        setShowCatalog(false);
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-medium transition cursor-pointer select-none ${
                        isSelected
                          ? 'bg-orange-500 text-white border-orange-500 shadow-xs font-bold'
                          : isHidden
                          ? 'bg-zinc-200/60 dark:bg-zinc-800/60 text-zinc-400 dark:text-zinc-500 border-dashed border-zinc-300 dark:border-zinc-700 opacity-60'
                          : 'bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-orange-400 hover:text-orange-600 shadow-2xs'
                      }`} aria-pressed={(isHidden)}
                    >
                      <img
                        src={`/assets/decor/${encodeURIComponent(item.filename)}`}
                        alt={item.name}
                        className="w-4 h-4 object-contain shrink-0"
                        onError={e => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                      <span className="truncate max-w-[100px]">{item.name}</span>
                      {isHidden && <EyeOff className="w-3 h-3 text-zinc-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Catalog Drawer to pick new elements */}
          {showCatalog && (
            <div className="p-3 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl border border-dashed border-orange-300 dark:border-orange-700/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                  Escolha uma ilustração da Alphabeto:
                </span>
                <span className="text-[10px] text-zinc-400">16 disponíveis</span>
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto p-1">
                {OFFICIAL_CATALOG.map(entry => (
                  <button
                    key={entry.name}
                    type="button"
                    onClick={() => {
                      onAddItem(entry);
                      setShowCatalog(false);
                    }}
                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-orange-500 hover:bg-orange-50/50 dark:hover:bg-orange-950/20 flex flex-col items-center gap-1 text-center transition cursor-pointer group"
                  >
                    <img
                      src={`/assets/decor/${encodeURIComponent(entry.filename)}`}
                      alt={entry.label}
                      className="w-8 h-8 object-contain group-hover:scale-110 transition-transform"
                    />
                    <span className="text-[9px] font-medium text-zinc-600 dark:text-zinc-400 truncate w-full">
                      {entry.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Selected Element Detailed Controls */}
          {selectedItem && (
            <div className="space-y-3 bg-zinc-50 dark:bg-zinc-800/40 p-3.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800">
              {/* Item Title & Quick Actions */}
              <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 p-1 flex items-center justify-center">
                    <img
                      src={`/assets/decor/${encodeURIComponent(selectedItem.filename)}`}
                      alt={selectedItem.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <span className="font-bold text-zinc-900 dark:text-zinc-100 text-xs block leading-tight">
                      {selectedItem.name}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400">
                      X: {Math.round(selectedItem.xPercent)}% · Y: {Math.round(selectedItem.yPercent)}% · {Math.round(selectedItem.widthPx)}px
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateItem(selectedItem.id, {
                        visible: selectedItem.visible === false ? true : false,
                      })
                    }
                    className={`p-1.5 rounded-lg border transition ${
                      selectedItem.visible !== false
                        ? 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200'
                        : 'border-amber-300 bg-amber-50 text-amber-600'
                    }`}
                    title={selectedItem.visible !== false ? 'Ocultar elemento' : 'Mostrar elemento'} aria-pressed={(selectedItem.visible !== false)}
                  >
                    {selectedItem.visible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateItem(selectedItem.id, {
                        isFlipped: !selectedItem.isFlipped,
                      })
                    }
                    className={`p-1.5 rounded-lg border transition ${
                      selectedItem.isFlipped
                        ? 'border-orange-500 bg-orange-50 text-orange-600 dark:bg-orange-950/40'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200'
                    }`}
                    title="Espelhar horizontalmente"
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDuplicateItem(selectedItem.id)}
                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 transition"
                    title="Duplicar elemento"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(selectedItem.id)}
                    className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                    title="Remover elemento"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 1. Posição Horizontal (X) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                    <Move className="w-3 h-3 text-orange-500" />
                    Posição Horizontal (X):
                  </span>
                  <span className="font-mono text-zinc-500 dark:text-zinc-400 font-bold">
                    {Math.round(selectedItem.xPercent)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="95"
                    step="1"
                    value={selectedItem.xPercent}
                    onChange={e =>
                      onUpdateItem(selectedItem.id, { xPercent: parseFloat(e.target.value) })
                    }
                    className="w-full accent-orange-500 h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-lg cursor-pointer"
                  />
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateItem(selectedItem.id, {
                          xPercent: Math.max(0, selectedItem.xPercent - 1),
                        })
                      }
                      className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 text-[10px] font-mono"
                    >
                      -1%
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateItem(selectedItem.id, {
                          xPercent: Math.min(95, selectedItem.xPercent + 1),
                        })
                      }
                      className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 text-[10px] font-mono"
                    >
                      +1%
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. Posição Vertical (Y) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                    <Move className="w-3 h-3 text-orange-500" />
                    Posição Vertical (Y):
                  </span>
                  <span className="font-mono text-zinc-500 dark:text-zinc-400 font-bold">
                    {Math.round(selectedItem.yPercent)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="95"
                    step="1"
                    value={selectedItem.yPercent}
                    onChange={e =>
                      onUpdateItem(selectedItem.id, { yPercent: parseFloat(e.target.value) })
                    }
                    className="w-full accent-orange-500 h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-lg cursor-pointer"
                  />
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateItem(selectedItem.id, {
                          yPercent: Math.max(0, selectedItem.yPercent - 1),
                        })
                      }
                      className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 text-[10px] font-mono"
                    >
                      -1%
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateItem(selectedItem.id, {
                          yPercent: Math.min(95, selectedItem.yPercent + 1),
                        })
                      }
                      className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 text-[10px] font-mono"
                    >
                      +1%
                    </button>
                  </div>
                </div>
              </div>

              {/* 3. Tamanho / Largura */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                    <Maximize2 className="w-3 h-3 text-orange-500" />
                    Tamanho / Largura:
                  </span>
                  <span className="font-mono text-zinc-500 dark:text-zinc-400 font-bold">
                    {Math.round(selectedItem.widthPx)} px
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="40"
                    max="450"
                    step="5"
                    value={selectedItem.widthPx}
                    onChange={e =>
                      onUpdateItem(selectedItem.id, { widthPx: parseFloat(e.target.value) })
                    }
                    className="w-full accent-orange-500 h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-lg cursor-pointer"
                  />
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateItem(selectedItem.id, {
                          widthPx: Math.max(40, selectedItem.widthPx - 10),
                        })
                      }
                      className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 text-[10px] font-mono"
                    >
                      -10
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateItem(selectedItem.id, {
                          widthPx: Math.min(450, selectedItem.widthPx + 10),
                        })
                      }
                      className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 text-[10px] font-mono"
                    >
                      +10
                    </button>
                  </div>
                </div>
              </div>

              {/* 4. Rotação & Opacidade em 2 colunas */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                {/* Rotação */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Rotação:</span>
                    <button
                      type="button"
                      onClick={() => onUpdateItem(selectedItem.id, { rotationDeg: 0 })}
                      className="text-[10px] text-orange-500 hover:underline font-mono cursor-pointer"
                      title="Zerar rotação"
                    >
                      {Math.round(selectedItem.rotationDeg)}° (zerar)
                    </button>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    value={selectedItem.rotationDeg}
                    onChange={e =>
                      onUpdateItem(selectedItem.id, { rotationDeg: parseFloat(e.target.value) })
                    }
                    className="w-full accent-orange-500 h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-lg cursor-pointer"
                  />
                </div>

                {/* Opacidade */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Opacidade:</span>
                    <span className="font-mono text-zinc-500 text-[10px]">
                      {Math.round(selectedItem.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={selectedItem.opacity}
                    onChange={e =>
                      onUpdateItem(selectedItem.id, { opacity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-orange-500 h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              {/* Dica de arrastar na tela */}
              <div className="p-2 rounded-lg bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/40 text-[10px] text-orange-700 dark:text-orange-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-orange-500" />
                <span>
                  <strong>Dica:</strong> Você também pode clicar e arrastar o elemento diretamente na tela com o mouse!
                </span>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onResetDefaults}
              className="flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-xs font-semibold transition cursor-pointer"
              title="Voltar às posições e tamanhos originais"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Padrão</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSave}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-98 text-white text-xs font-bold shadow-sm transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar Layout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
