import React from 'react';
import {
  Image as ImageIcon,
  Plus,
  Trash2,
  GripVertical,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { FichaState, FichaColor } from '../types';

export interface A4SheetPreviewProps {
  ficha: FichaState;
  isEditable?: boolean;
  activePrinterName: string;
  activeCarouselIndex: number;
  totalFichas: number;
  onNavigatePrev?: () => void;
  onNavigateNext?: () => void;
  onAddColorClick?: () => void;
  onColorClick?: (idx: number) => void;
  onComplementClick?: (idx: number) => void;
  onRemoveColor?: (idx: number) => void;
  onImageUploadClick?: () => void;
  onImagePaste?: (event: React.ClipboardEvent<HTMLDivElement>) => void;
  onCloseupUploadClick?: () => void;
  onCloseupPaste?: (event: React.ClipboardEvent<HTMLDivElement>) => void;
  onTogglePantones?: () => void;
  draggedColorIndex?: number | null;
  dragOverColorIndex?: number | null;
  onDragStart?: (e: React.DragEvent, idx: number) => void;
  onDragOver?: (e: React.DragEvent, idx: number) => void;
  onDragLeave?: (idx: number) => void;
  onDrop?: (e: React.DragEvent, idx: number) => void;
  onDragEnd?: () => void;
}

export const A4SheetPreview: React.FC<A4SheetPreviewProps> = ({
  ficha,
  isEditable = false,
  activePrinterName,
  activeCarouselIndex,
  totalFichas,
  onNavigatePrev,
  onNavigateNext,
  onAddColorClick,
  onColorClick,
  onComplementClick,
  onRemoveColor,
  onImageUploadClick,
  onImagePaste,
  onCloseupUploadClick,
  onCloseupPaste,
  onTogglePantones,
  draggedColorIndex = null,
  dragOverColorIndex = null,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}) => {
  const isSublimation = ficha.type === 'sublimation';

  return (
    <div
      className="w-[794px] min-h-[1123px] bg-white text-zinc-900 p-8 rounded-[24px] overflow-hidden flex flex-col justify-between select-none relative"
    >
      {/* Sheet Top Header */}
      <div>
        <div className="flex items-start justify-between">
          {/* Left: Brand Logo */}
          <div className="w-[200px] flex items-center">
            <img
              src="/assets/logo.svg"
              alt="Alphabeto"
              className="h-10 w-auto object-contain select-none"
            />
          </div>

          {/* Center: Ficha indicator & Desenhista/Modelista */}
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <div className="bg-zinc-100/90 text-zinc-800 text-[11px] font-bold px-3 py-1 rounded-full shadow-2xs border border-zinc-200/80 inline-flex items-center justify-center gap-1.5">
              {isEditable && onNavigatePrev && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigatePrev();
                  }}
                  className="text-zinc-400 hover:text-orange-600 transition cursor-pointer p-0.5"
                  title="Ficha anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
              <span>
                Ficha {String(activeCarouselIndex + 1).padStart(2, '0')} de {String(Math.max(1, totalFichas)).padStart(2, '0')}
              </span>
              {isEditable && onNavigateNext && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigateNext();
                  }}
                  className="text-zinc-400 hover:text-orange-600 transition cursor-pointer p-0.5"
                  title="Próxima ficha"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {!isSublimation && (
              <div className="flex items-center justify-center gap-10 mt-1.5 text-center">
                <div>
                  <span className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider block">
                    DESENHISTA
                  </span>
                  <span className="text-xs font-semibold text-zinc-800">
                    {ficha.designer || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider block">
                    MODELISTA
                  </span>
                  <span className="text-xs font-semibold text-zinc-800">
                    {ficha.patternMaker || '—'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Process title stays in the sheet header. */}
          <div className="w-[220px] text-right">
            <p className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase">
              {isSublimation ? 'FICHA TÉCNICA DE SUBLIMAÇÃO' : 'FICHA TÉCNICA DE SILK'}
            </p>
            <p className="text-2xl font-black text-orange-500 tracking-tight leading-none my-0.5">
              {isSublimation ? 'SUBLIMAÇÃO' : 'SILK'}
            </p>
          </div>
        </div>

        {/* Orange horizontal bar */}
        <div className="h-[3px] bg-orange-500 w-full my-3.5 rounded-full" />

        {/* SILK LAYOUT */}
        {!isSublimation && (
          <div className="grid grid-cols-12 gap-4 h-[948px]">
            {/* Left Column: product, observations, background and colors */}
            <div className="col-span-8 flex flex-col gap-3.5 min-h-0">
              {/* Identificação do Produto */}
              <div className="bg-white rounded-2xl border border-zinc-200/90 p-3.5 shadow-2xs h-[70px] shrink-0 flex items-center gap-3">
                <div className="min-w-0">
                  <span className="text-[9px] font-bold uppercase text-zinc-400 tracking-wider block mb-1">IDENTIFICAÇÃO DO PRODUTO</span>
                  <span className="text-2xl font-black text-zinc-900 tracking-tight truncate block">{ficha.code || 'CÓDIGO'}</span>
                </div>
                <div className="bg-zinc-50 border border-zinc-200/70 rounded-xl px-2 py-1.5 min-w-[88px] max-w-[145px] self-stretch flex flex-col justify-center">
                  <span className="text-[8px] font-bold text-zinc-400 uppercase block">TECIDO</span>
                  <span className="text-[11px] font-bold text-zinc-800 truncate block mt-0.5" title={ficha.fabric}>{ficha.fabric || '—'}</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200/90 px-3.5 py-3 shadow-2xs h-[108px] shrink-0">
                <span className="text-[9px] font-bold uppercase text-zinc-400 tracking-wider block mb-1">OBSERVAÇÕES:</span>
                <p className="text-xs text-zinc-800 whitespace-pre-wrap break-words line-clamp-4">{ficha.observations || ''}</p>
              </div>

              <div className="bg-zinc-50 rounded-2xl border border-zinc-200/90 px-2.5 py-2 shadow-2xs h-[52px] w-[205px] shrink-0">
                <span className="text-[9px] font-bold uppercase text-zinc-400 tracking-wider block">FUNDO</span>
                <span className="text-[11px] font-bold text-zinc-800 truncate block mt-0.5" title={ficha.background}>{ficha.background || '—'}</span>
              </div>

              {/* Cores da Estampa */}
              <div className="bg-white rounded-2xl border border-zinc-200/90 p-3.5 shadow-2xs flex-1 min-h-0 flex flex-col">
                <div className="flex items-center justify-between pb-2 mb-1 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-zinc-900">
                      CORES DA ESTAMPA
                    </span>
                    {isEditable && (
                      <span className="text-[10px] text-zinc-400 font-medium hidden sm:inline">
                        (arraste para ordenar)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="border border-orange-500/40 text-orange-600 bg-orange-50/60 text-[11px] font-bold px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                      <span>{activePrinterName.toLowerCase().includes('mimaki') ? activePrinterName : 'Cores Reais'}</span>
                      <span className="text-orange-500 text-[9px]">⌵</span>
                    </div>
                    {isEditable && onAddColorClick && (
                      <button
                        type="button"
                        onClick={onAddColorClick}
                        className="w-6 h-6 rounded-lg bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center font-bold text-sm shadow-2xs transition cursor-pointer"
                        title="Adicionar cor"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* List of color rows */}
                <div className="flex-1 min-h-0 flex flex-col">
                  {(ficha.colors || []).length === 0 ? (
                    <div className="py-6 text-center text-zinc-400">
                      <p className="text-xs italic">Nenhuma cor inserida ainda.</p>
                      {isEditable && onAddColorClick && (
                        <button
                          type="button"
                          onClick={onAddColorClick}
                          className="mt-2 text-xs font-bold text-orange-500 hover:underline cursor-pointer"
                        >
                          + Adicionar cores da estampa
                        </button>
                      )}
                    </div>
                  ) : (
                    (ficha.colors || []).map((c: FichaColor, idx: number) => (
                      <div
                        key={`${c.hex}-${idx}`}
                        role={isEditable ? 'button' : undefined}
                        tabIndex={isEditable ? 0 : undefined}
                        onClick={isEditable && onColorClick ? () => onColorClick(idx) : undefined}
                        onKeyDown={
                          isEditable && onColorClick
                            ? event => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault();
                                  onColorClick(idx);
                                }
                              }
                            : undefined
                        }
                        draggable={isEditable}
                        onDragStart={isEditable && onDragStart ? (e) => onDragStart(e, idx) : undefined}
                        onDragOver={isEditable && onDragOver ? (e) => onDragOver(e, idx) : undefined}
                        onDragLeave={isEditable && onDragLeave ? () => onDragLeave(idx) : undefined}
                        onDrop={isEditable && onDrop ? (e) => onDrop(e, idx) : undefined}
                        onDragEnd={isEditable && onDragEnd ? onDragEnd : undefined}
                        className={`flex-1 max-h-[72px] min-h-0 flex items-center justify-between py-1 px-1.5 border-b border-zinc-100 last:border-b-0 rounded-xl transition-all group select-none ${
                          isEditable ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          draggedColorIndex === idx
                            ? 'opacity-35 bg-orange-50/80 border-dashed border-orange-400 scale-[0.98]'
                            : dragOverColorIndex === idx
                            ? 'bg-orange-100/70 ring-2 ring-orange-500/50 ring-inset shadow-xs scale-[1.01]'
                            : 'hover:bg-orange-50/20'
                        }`}
                        title={isEditable ? "Clique para editar esta cor ou arraste para alterar a ordem" : undefined}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isEditable && (
                            <div
                              className="p-0.5 text-zinc-300 group-hover:text-zinc-500 hover:text-orange-500 transition cursor-grab active:cursor-grabbing shrink-0"
                              title="Puxar e arrastar para alterar a ordem"
                            >
                              <GripVertical className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <span
                            className="text-xs font-bold text-zinc-400 w-5 text-right font-mono shrink-0"
                            title={`Tela ${String(c.tela ?? (idx + 1)).padStart(2, '0')}`}
                          >
                            {String(c.tela ?? (idx + 1)).padStart(2, '0')}
                          </span>
                          <div
                            className="w-8 h-8 rounded-lg border border-black/10 shadow-inner shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-black text-zinc-900 truncate leading-tight">
                              {c.name || 'Cor não definida'}
                            </p>
                            <p className="text-xs font-black text-[#1E3A8A] truncate leading-tight" title={`${c.reference || 'Sem referência'}${c.paletteTitle ? ` · ${c.paletteTitle}` : ''}`}>
                              {c.reference ? c.reference : 'Sem referência'}
                              {c.paletteTitle ? ` · ${c.paletteTitle}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isEditable && onComplementClick ? (
                            <button
                              type="button"
                              onClick={event => {
                                event.stopPropagation();
                                onComplementClick(idx);
                              }}
                              onKeyDown={event => event.stopPropagation()}
                              className={`max-w-[94px] min-w-[76px] text-center text-[9px] font-extrabold uppercase leading-tight rounded-lg px-1.5 py-1 border transition cursor-pointer ${
                                c.complement
                                  ? 'text-red-600 bg-red-50 border-red-200 hover:bg-red-100'
                                  : 'text-red-400 bg-white border-dashed border-red-200 hover:border-red-400'
                              }`}
                              title={c.complement || 'Adicionar acabamento ou complemento para esta cor'}
                              aria-label={`Acabamento da tela ${String(c.tela ?? idx + 1).padStart(2, '0')}: ${c.complement || 'adicionar'}`}
                            >
                              <span className="line-clamp-2 break-words">{c.complement || '+ Acabamento'}</span>
                            </button>
                          ) : c.complement ? (
                            <span className="max-w-[94px] line-clamp-2 break-words text-center text-[9px] font-extrabold uppercase leading-tight text-red-600" title={c.complement}>
                              {c.complement}
                            </span>
                          ) : null}
                          <span className="text-xs font-bold font-mono text-orange-500 tracking-tight">
                            {c.hex?.toUpperCase()}
                          </span>
                          {isEditable && onRemoveColor && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveColor(idx);
                              }}
                              onMouseDown={(e) => e.stopPropagation()}
                              className="opacity-0 group-hover:opacity-100 p-1 text-zinc-300 hover:text-red-500 transition cursor-pointer"
                              title="Remover cor"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: piece, print close-up and production */}
            <div className="col-span-4 flex flex-col gap-3.5 min-h-0">
              {/* Arte / Peça */}
              <div className="bg-white rounded-2xl border border-zinc-200/90 p-3.5 shadow-2xs h-[365px] shrink-0 flex flex-col">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-900">
                    ARTE / PEÇA
                  </span>
                  <span className="text-[10px] font-bold text-orange-500 uppercase">
                    {ficha.placement?.toLowerCase().includes('frente') || !ficha.placement
                      ? 'Frente'
                      : ficha.placement}
                  </span>
                </div>

                {/* Garment artwork container */}
                <div
                  onClick={isEditable && onImageUploadClick ? onImageUploadClick : undefined}
                  onPaste={isEditable ? onImagePaste : undefined}
                  onKeyDown={isEditable && onImageUploadClick ? event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onImageUploadClick();
                    }
                  } : undefined}
                  role={isEditable ? 'button' : undefined}
                  tabIndex={isEditable ? 0 : undefined}
                  aria-label={isEditable ? 'Imagem da peça: clique para anexar ou cole um print com Ctrl+V' : undefined}
                  className={`flex-1 min-h-0 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-2 my-2 flex items-center justify-center relative overflow-hidden group ${
                    isEditable ? 'cursor-pointer hover:border-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-500 transition' : ''
                  }`}
                  title={isEditable ? 'Clique para trocar a imagem ou cole um print com Ctrl+V' : undefined}
                >
                  {ficha.imageData ? (
                    <img
                      src={ficha.imageData}
                      alt="Arte / Peça"
                      className="max-h-full max-w-full object-contain rounded-xl"
                    />
                  ) : (
                    <div className="text-center text-zinc-400 p-4">
                      <ImageIcon className="w-10 h-10 mx-auto mb-1 opacity-30 text-orange-500" />
                      <span className="text-[10px] font-bold uppercase tracking-wider block">
                        {isEditable ? 'Anexar ou colar print (Ctrl+V)' : 'Sem Arte Anexada'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Grade underneath */}
                <div className="text-center font-black text-xs text-zinc-900 tracking-wider pt-1">
                  {ficha.grade || '2-4-6-8-10-12'}
                </div>
              </div>

              {/* Close da Estampa */}
              <div className="bg-white rounded-2xl border border-zinc-200/90 p-3.5 shadow-2xs h-[365px] shrink-0 flex flex-col">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-900">CLOSE ESTAMPA</span>
                  <span className="text-[10px] font-bold text-orange-500 uppercase">
                    {ficha.placement?.toLowerCase().includes('frente') || !ficha.placement ? 'Frente' : ficha.placement}
                  </span>
                </div>
                <div
                  onClick={isEditable && onCloseupUploadClick ? onCloseupUploadClick : undefined}
                  onPaste={isEditable ? onCloseupPaste : undefined}
                  onKeyDown={isEditable && onCloseupUploadClick ? event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onCloseupUploadClick();
                    }
                  } : undefined}
                  role={isEditable ? 'button' : undefined}
                  tabIndex={isEditable ? 0 : undefined}
                  aria-label={isEditable ? 'Close da estampa: clique para anexar ou cole um print com Ctrl+V' : undefined}
                  className={`flex-1 min-h-0 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-2 my-2 flex items-center justify-center relative overflow-hidden ${isEditable ? 'cursor-pointer hover:border-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-500 transition' : ''}`}
                  title={isEditable ? 'Clique para trocar o close ou cole um print com Ctrl+V' : undefined}
                >
                  {ficha.closeupImageData ? (
                    <img src={ficha.closeupImageData} alt="Close da estampa" className="max-h-full max-w-full object-contain rounded-xl" />
                  ) : (
                    <div className="text-center text-zinc-400 p-4">
                      <ImageIcon className="w-10 h-10 mx-auto mb-1 opacity-30 text-orange-500" />
                      <span className="text-[10px] font-bold uppercase tracking-wider block">
                        {isEditable ? 'Anexar ou colar print (Ctrl+V)' : 'Sem Close Anexado'}
                      </span>
                    </div>
                  )}
                </div>
                <div className="text-center font-black text-xs text-zinc-900 tracking-wider pt-1">{ficha.grade || '2-4-6-8-10-12'}</div>
              </div>

              {/* Produção */}
              <div className="bg-zinc-50/70 rounded-2xl border border-zinc-200/90 p-3.5 shadow-2xs flex-1 min-h-0">
                <span className="text-[9px] font-bold uppercase text-zinc-400 tracking-wider block mb-1">
                  PRODUÇÃO
                </span>
                <h4 className="text-lg font-black text-slate-900 mb-2.5">
                  {ficha.machine || ficha.supplier || 'Silemar'}
                </h4>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-zinc-400">PONTO</span>
                    <span className="font-bold text-zinc-800">{ficha.point || 'Redondo'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-zinc-400">ÂNGULO</span>
                    <span className="font-bold text-zinc-800">{ficha.angle || '67,5'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-zinc-400">LINHAS/CM</span>
                    <span className="font-bold text-zinc-800">{ficha.lines || '19,5'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUBLIMAÇÃO LAYOUT */}
        {isSublimation && (
          <div className="space-y-3.5">
            {/* Card 1: Referência / Item, Desenhista & Tecido */}
            <div className="bg-white rounded-2xl border border-zinc-200/90 p-4 shadow-2xs">
              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-8">
                  <span className="text-[9px] font-bold uppercase text-zinc-400 tracking-wider block mb-1">
                    REFERÊNCIA / ITEM
                  </span>
                  <h3 className="text-xl font-black text-zinc-900">
                    {ficha.code || '65356'} / {ficha.jobLine || '7C Abril'}
                  </h3>
                </div>
                <div className="col-span-4">
                  <span className="text-[9px] font-bold uppercase text-zinc-400 tracking-wider block mb-1">
                    DESENHISTA
                  </span>
                  <span className="text-sm font-bold text-zinc-800">
                    {ficha.designer || '—'}
                  </span>
                </div>
                <div className="col-span-12 border-t border-zinc-100 pt-2">
                  <span className="text-[9px] font-bold uppercase text-zinc-400 tracking-wider block mb-1">
                    TECIDO
                  </span>
                  <span className="text-sm font-bold text-zinc-800 break-words">
                    {ficha.fabric || '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Card 2: Fotos da Estampa */}
            <div className="bg-white rounded-2xl border border-zinc-200/90 p-4 shadow-2xs">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-100">
                <span className="text-xs font-black uppercase tracking-wider text-zinc-900">
                  FOTOS DA ESTAMPA
                </span>
                <div className="flex items-center gap-2">
                  {isEditable && onTogglePantones && (
                    <button
                      type="button"
                      onClick={onTogglePantones}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                        ficha.pantonesEnabled !== false
                          ? 'bg-orange-500 text-white shadow-2xs'
                          : 'bg-zinc-200 text-zinc-600'
                      }`}
                    >
                      <span>Pantones incluídos</span>
                    </button>
                  )}

                  {isEditable && onImageUploadClick && (
                    <button
                      type="button"
                      onClick={onImageUploadClick}
                      className="px-3 py-1 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <span>+ Foto</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Large Photo of Print */}
              <div
                onClick={isEditable && onImageUploadClick ? onImageUploadClick : undefined}
                onPaste={isEditable ? onImagePaste : undefined}
                onKeyDown={isEditable && onImageUploadClick ? event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onImageUploadClick();
                  }
                } : undefined}
                role={isEditable ? 'button' : undefined}
                tabIndex={isEditable ? 0 : undefined}
                aria-label={isEditable ? 'Foto da estampa: clique para anexar ou cole um print com Ctrl+V' : undefined}
                className={`min-h-[270px] rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/40 flex flex-col items-center justify-center p-4 relative overflow-hidden group ${
                  isEditable ? 'cursor-pointer hover:border-orange-400 hover:bg-orange-50/10 focus:outline-none focus:ring-2 focus:ring-orange-500 transition' : ''
                }`}
                title={isEditable ? 'Clique para adicionar a foto ou cole um print com Ctrl+V' : undefined}
              >
                {ficha.imageData ? (
                  <img
                    src={ficha.imageData}
                    alt="Foto da estampa"
                    className="max-h-[260px] w-auto object-contain rounded-xl shadow-xs"
                  />
                ) : (
                  <div className="text-center text-zinc-400 py-10">
                    <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-400 group-hover:text-orange-500 group-hover:scale-105 transition">
                      <ImageIcon className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 block group-hover:text-orange-600 transition">
                      {isEditable ? 'ANEXAR OU COLAR PRINT (CTRL+V)' : 'SEM FOTO DA ESTAMPA'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Card 3: Cores da Estampa (2 columns) */}
            <div className="bg-white rounded-2xl border border-zinc-200/90 p-4 shadow-2xs">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-900">
                    CORES DA ESTAMPA
                  </span>
                  {isEditable && (
                    <span className="text-[10px] text-zinc-400 font-medium hidden sm:inline">
                      (arraste para ordenar)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="border border-orange-500/40 text-orange-600 bg-orange-50/60 text-[11px] font-bold px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                    <span>{activePrinterName.toLowerCase().includes('mimaki') ? activePrinterName : 'Mimaki TS300'}</span>
                    <span className="text-orange-500 text-[9px]">⌵</span>
                  </div>
                  {isEditable && onAddColorClick && (
                    <button
                      type="button"
                      onClick={onAddColorClick}
                      className="w-6 h-6 rounded-lg bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center font-bold text-sm shadow-2xs transition cursor-pointer"
                      title="Adicionar cor"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* 2-Column Color Swatches Grid */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 pt-1">
                {(ficha.colors || []).length === 0 ? (
                  <div className="col-span-2 py-6 text-center text-zinc-400">
                    <p className="text-xs italic">Nenhuma cor inserida ainda.</p>
                    {isEditable && onAddColorClick && (
                      <button
                        type="button"
                        onClick={onAddColorClick}
                        className="mt-2 text-xs font-bold text-orange-500 hover:underline cursor-pointer"
                      >
                        + Adicionar cores da estampa
                      </button>
                    )}
                  </div>
                ) : (
                  (ficha.colors || []).map((c: FichaColor, idx: number) => (
                    <div
                      key={`${c.hex}-${idx}`}
                      role={isEditable ? 'button' : undefined}
                      tabIndex={isEditable ? 0 : undefined}
                      onClick={isEditable && onColorClick ? () => onColorClick(idx) : undefined}
                      onKeyDown={
                        isEditable && onColorClick
                          ? event => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                onColorClick(idx);
                              }
                            }
                          : undefined
                      }
                      draggable={isEditable}
                      onDragStart={isEditable && onDragStart ? (e) => onDragStart(e, idx) : undefined}
                      onDragOver={isEditable && onDragOver ? (e) => onDragOver(e, idx) : undefined}
                      onDragLeave={isEditable && onDragLeave ? () => onDragLeave(idx) : undefined}
                      onDrop={isEditable && onDrop ? (e) => onDrop(e, idx) : undefined}
                      onDragEnd={isEditable && onDragEnd ? onDragEnd : undefined}
                      className={`flex items-center justify-between py-1.5 px-1.5 border-b border-zinc-100 last:border-b-0 rounded-xl transition-all group select-none ${
                        isEditable ? 'cursor-grab active:cursor-grabbing' : ''
                      } ${
                        draggedColorIndex === idx
                          ? 'opacity-35 bg-orange-50/80 border-dashed border-orange-400 scale-[0.98]'
                          : dragOverColorIndex === idx
                          ? 'bg-orange-100/70 ring-2 ring-orange-500/50 ring-inset shadow-xs scale-[1.01]'
                          : 'hover:bg-orange-50/20'
                      }`}
                      title={isEditable ? "Clique para editar esta cor ou arraste para alterar a ordem" : undefined}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isEditable && (
                          <div
                            className="p-0.5 text-zinc-300 group-hover:text-zinc-500 hover:text-orange-500 transition cursor-grab active:cursor-grabbing shrink-0"
                            title="Puxar e arrastar para alterar a ordem"
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </div>
                        )}
                        <span
                          className="text-xs font-bold text-zinc-400 w-5 text-right font-mono shrink-0"
                          title={`Tela ${String(c.tela ?? (idx + 1)).padStart(2, '0')}`}
                        >
                          {String(c.tela ?? (idx + 1)).padStart(2, '0')}
                        </span>
                        <div
                          className="w-8 h-8 rounded-lg border border-black/10 shadow-inner shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-black text-zinc-900 truncate leading-tight">
                            {c.name || 'Cor não definida'}
                          </p>
                          <p className="text-xs font-black text-[#1E3A8A] truncate leading-tight" title={`${c.reference || 'Sem referência'}${c.paletteTitle ? ` · ${c.paletteTitle}` : ''}`}>
                            {c.reference || 'Sem referência'}{c.paletteTitle ? ` · ${c.paletteTitle}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold font-mono text-orange-500 tracking-tight">
                          {c.hex?.toUpperCase()}
                        </span>
                        {isEditable && onRemoveColor && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveColor(idx);
                            }}
                            onMouseDown={(e) => e.stopPropagation()}
                            className="opacity-0 group-hover:opacity-100 p-1 text-zinc-300 hover:text-red-500 transition cursor-pointer"
                            title="Remover cor"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sheet Footer */}
      <div className="pt-4 relative flex items-center justify-between text-[9px] font-bold uppercase tracking-wider mt-6 before:absolute before:top-0 before:left-0 before:right-0 before:h-px before:rounded-full before:bg-zinc-200">
        <span className="text-zinc-400">ALPHA CARTELAS · FICHA TÉCNICA</span>
        <span className="text-orange-500">DESENVOLVIDO POR HENRIQUE DESIGN</span>
      </div>
    </div>
  );
};
