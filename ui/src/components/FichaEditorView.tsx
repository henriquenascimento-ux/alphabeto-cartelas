import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Save,
  Download,
  FilePlus,
  Copy,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Upload,
  Plus,
  Trash2,
  Sparkles,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { FichaState, FichaColor, Palette } from '../types';
import { exportReferencePdf, exportReferenceAi, downloadBlob, generateFichaFilename } from '../utils/exportUtils';
import { FichaColorPickerModal } from './FichaColorPickerModal';
import { A4SheetPreview } from './A4SheetPreview';
import { useFichaCarousel } from './useFichaCarousel';
import { FICHA_PAPER_WIDTH, fichaCarouselFit } from '../utils/fichaCarouselLayout';
import { getFichaReferenceId, groupFichasByReference } from '../utils/fichaGroups';
import type { FichaSaveFeedback } from '../utils/fichaSave';

const COMPLEMENT_PRESETS = ["Marca d'água", 'Floco', 'Relevo', 'Metal Color', 'Glitter', 'Puff', 'Foil', 'Base'];
const GRADE_OPTIONS: readonly string[] = [
  '2-4-6-8-10-12',
  'P-M-G-GG',
  'M-G-GG-EX',
  'P-M-G',
  '3-6 / 6-9 / 9-12 / 12-18',
  'Único',
];

function actionErrorMessage(error: unknown, fallback: string): string {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' && error.message
    ? error.message : fallback;
}

interface Props {
  mode?: 'create' | 'edit';
  currentFicha: FichaState;
  siblingFichas: FichaState[];
  currentFichaIndex: number;
  onSelectSiblingFicha: (index: number) => void;
  allFichas?: FichaState[];
  onSelectFicha?: (ficha: FichaState) => void;
  onUpdateFicha: (ficha: FichaState) => void;
  onSaveFicha: (ficha: FichaState) => Promise<FichaSaveFeedback | void>;
  folderPanel?: React.ReactNode;
  onDeleteFicha?: (id: string) => Promise<void> | void;
  onGoToLibrary?: () => void;
  onNewFicha: () => void;
  onDuplicateCombination: () => void;
  onToggleSublimation: () => void;
  palettes: Palette[];
  printerOverrides: Record<string, string>;
  activePrinterName: string;
  activePrinterId?: string;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const FichaEditorView: React.FC<Props> = ({
  mode = 'edit',
  currentFicha,
  siblingFichas,
  currentFichaIndex,
  onSelectSiblingFicha,
  allFichas = [],
  onSelectFicha,
  onUpdateFicha,
  onSaveFicha,
  folderPanel,
  onDeleteFicha,
  onGoToLibrary,
  onNewFicha,
  onDuplicateCombination,
  onToggleSublimation,
  palettes,
  printerOverrides,
  activePrinterName,
  activePrinterId = 'cores-digitais',
  onShowToast,
}) => {
  const [scaleMode, setScaleMode] = useState<'fit' | '100' | 'custom'>('fit');
  const [zoomScale, setZoomScale] = useState(0.62);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(false);
  const [editingColorIndex, setEditingColorIndex] = useState<number | null>(null);
  const [editingComplementIndex, setEditingComplementIndex] = useState<number | null>(null);
  const [complementDraft, setComplementDraft] = useState('');
  useEffect(() => setEditingComplementIndex(null), [currentFicha.id]);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingAi, setIsExportingAi] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const mutationInProgressRef = useRef(false);
  const isMutating = isSaving || isDeleting;
  const referenceLabel = (currentFicha.code || '').trim() || 'sem código';

  useEffect(() => setIsDeleteModalOpen(false), [currentFicha.id]);

  // Phones fit the current sheet; larger screens keep the complete carousel.
  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const [stageDimensions, setStageDimensions] = useState({ width: 0, height: 0, mobile: false });

  useEffect(() => {
    const el = stageViewportRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageDimensions({ width: rect.width, height: rect.height, mobile: window.matchMedia('(max-width: 639px)').matches });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    window.addEventListener('resize', updateSize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const SHEET_WIDTH = FICHA_PAPER_WIDTH;

  // The complete carousel belongs to the current reference, including drafts.
  const carouselList = useMemo(() => {
    const referenceId = getFichaReferenceId(currentFicha);
    const map = new Map<string, FichaState>();

    // Other library references must never appear in navigation or side previews.
    (allFichas || []).forEach(f => {
      if (f.id && getFichaReferenceId(f) === referenceId) map.set(f.id, f);
    });

    // Working combinations and the current draft replace their saved values.
    (siblingFichas || []).forEach(f => {
      if (f.id && getFichaReferenceId(f) === referenceId) map.set(f.id, f);
    });

    // Ensure current ficha is in the set
    if (currentFicha?.id) {
      map.set(currentFicha.id, currentFicha);
    }

    return groupFichasByReference(Array.from(map.values()))
      .find(group => group.id === referenceId)?.fichas || [currentFicha];
  }, [siblingFichas, currentFicha, allFichas]);

  const activeCarouselIndex = useMemo(() => {
    const idx = carouselList.findIndex(f => f.id === currentFicha.id);
    return idx >= 0 ? idx : 0;
  }, [carouselList, currentFicha.id]);

  // Infinite/circular carousel navigation:
  // If there's no ficha before the current one (e.g. index 0), wrap around to the last ficha
  // If there's no ficha after the current one, wrap around to the first ficha
  // This guarantees there is NEVER a hole on either side and the transition is seamless
  const totalFichasCount = Math.max(1, carouselList.length);
  const prevIndex = (activeCarouselIndex - 1 + totalFichasCount) % totalFichasCount;
  const nextIndex = (activeCarouselIndex + 1) % totalFichasCount;
  const prevFicha = carouselList[prevIndex] || currentFicha;
  const nextFicha = carouselList[nextIndex] || currentFicha;
  const carousel = useFichaCarousel(currentFicha.id, activeCarouselIndex, totalFichasCount);
  const { sheetHeight, previewHeight } = carousel;
  const isMobilePreview = stageDimensions.mobile;
  const previewWidth = isMobilePreview ? SHEET_WIDTH : carousel.width;
  const visiblePreviewHeight = isMobilePreview ? sheetHeight : previewHeight;
  const autoFitScale = isMobilePreview
    ? Math.min(stageDimensions.width * 0.95 / SHEET_WIDTH, stageDimensions.height * 0.95 / sheetHeight)
    : fichaCarouselFit(stageDimensions.width, stageDimensions.height, previewHeight, totalFichasCount);
  const currentScale = scaleMode === 'fit' ? autoFitScale : scaleMode === '100' ? 1 : zoomScale;

  // Navigate to a specific ficha in the carousel (with circular wrap-around)
  const handleNavigateCarousel = (targetIdx: number, direction: -1 | 1) => {
    if (mutationInProgressRef.current || isDeleteModalOpen || isColorPickerOpen || editingComplementIndex !== null || carouselList.length < 2) return;
    const normalizedIdx = ((targetIdx % carouselList.length) + carouselList.length) % carouselList.length;
    const targetFicha = carouselList[normalizedIdx];
    carousel.navigate(direction, () => {
      if (onSelectFicha) {
        onSelectFicha(targetFicha);
      } else {
        const sibIdx = siblingFichas.findIndex(s => s.id === targetFicha.id);
        if (sibIdx >= 0) {
          onSelectSiblingFicha(sibIdx);
        } else {
          onUpdateFicha(targetFicha);
        }
      }
      onShowToast(
        `Ficha ${String(normalizedIdx + 1).padStart(2, '0')} de ${String(carouselList.length).padStart(2, '0')}: ${
          targetFicha.code || 'REF'
        } (${targetFicha.combination || 'Combinação'})`
      );
    }, targetFicha.id);
  };

  // Keyboard navigation: ArrowLeft / ArrowRight
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleNavigateCarousel(activeCarouselIndex - 1, -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNavigateCarousel(activeCarouselIndex + 1, 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeCarouselIndex, carouselList, isMutating, isDeleteModalOpen, isColorPickerOpen, editingComplementIndex]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const closeupFileInputRef = useRef<HTMLInputElement | null>(null);

  // Field change helper
  const handleFieldChange = <Field extends keyof FichaState>(field: Field, value: FichaState[Field]) => {
    if (mutationInProgressRef.current) return;
    onUpdateFicha({
      ...currentFicha,
      [field]: value,
    });
  };

  // File selection and Ctrl+V share the same validation for each image slot.
  const handleImageFile = (file: File, target: 'piece' | 'closeup' = 'piece') => {
    if (mutationInProgressRef.current) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onShowToast('Use uma imagem PNG, JPG ou WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onShowToast('A imagem deve ter até 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (!mutationInProgressRef.current && typeof reader.result === 'string') {
        onUpdateFicha(target === 'closeup'
          ? { ...currentFicha, closeupImageData: reader.result }
          : {
              ...currentFicha,
              imageData: reader.result,
              images: [reader.result],
              sublimationGallery: [reader.result],
            });
        onShowToast(target === 'closeup' ? 'Close da estampa anexado à ficha!' : 'Imagem da peça anexada à ficha!');
      }
    };
    reader.onerror = () => onShowToast('Não foi possível ler a imagem. Tente novamente.');
    reader.readAsDataURL(file);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImageFile(file);
    e.target.value = '';
  };

  const handleCloseupUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImageFile(file, 'closeup');
    e.target.value = '';
  };

  const handleImagePaste = (e: React.ClipboardEvent<HTMLDivElement>, target: 'piece' | 'closeup' = 'piece') => {
    const item = Array.from(e.clipboardData.items).find(entry => entry.type.startsWith('image/'));
    const file = item?.getAsFile() || Array.from(e.clipboardData.files).find(entry => entry.type.startsWith('image/'));
    if (!file) return;
    e.preventDefault();
    e.stopPropagation();
    handleImageFile(file, target);
  };

  const handleRemoveImage = () => {
    if (mutationInProgressRef.current) return;
    onUpdateFicha({ ...currentFicha, imageData: null, images: [], sublimationGallery: [] });
  };

  const handleRemoveCloseup = () => {
    if (mutationInProgressRef.current) return;
    onUpdateFicha({ ...currentFicha, closeupImageData: null });
  };

  const openColorPicker = (colorIndex: number | null = null) => {
    if (mutationInProgressRef.current) return;
    setEditingColorIndex(colorIndex);
    setIsColorPickerOpen(true);
  };

  const openComplementEditor = (index: number) => {
    if (mutationInProgressRef.current) return;
    setComplementDraft(currentFicha.colors?.[index]?.complement || '');
    setEditingComplementIndex(index);
  };

  const saveComplement = () => {
    if (mutationInProgressRef.current) return;
    if (editingComplementIndex === null || !currentFicha.colors?.[editingComplementIndex]) return;
    const colors = [...currentFicha.colors];
    colors[editingComplementIndex] = {
      ...colors[editingComplementIndex],
      complement: complementDraft.trim().slice(0, 90),
    };
    handleFieldChange('colors', colors);
    setEditingComplementIndex(null);
  };

  // Color addition and replacement
  const handleAddColor = (color: FichaColor) => {
    if (mutationInProgressRef.current) return;
    const existing = [...(currentFicha.colors || [])];
    if (editingColorIndex !== null && existing[editingColorIndex]) {
      const current = existing[editingColorIndex];
      existing[editingColorIndex] = {
        ...current,
        ...color,
        tela: current.tela ?? editingColorIndex + 1,
      };
      handleFieldChange('colors', existing);
      setEditingColorIndex(null);
      onShowToast(`Cor da tela ${String(current.tela ?? editingColorIndex + 1).padStart(2, '0')} atualizada!`);
      return;
    }

    if (existing.length >= 14) {
      onShowToast('A ficha comporta até 14 cores.');
      return;
    }

    const newColor: FichaColor = {
      ...color,
      tela: color.tela ?? (existing.length + 1),
    };
    handleFieldChange('colors', [...existing, newColor]);
    setEditingColorIndex(null);
    onShowToast(`Cor ${color.name} adicionada à ficha (Tela ${String(newColor.tela).padStart(2, '0')})!`);
  };

  // Color removal
  const handleRemoveColor = (idx: number) => {
    const existing = [...(currentFicha.colors || [])];
    existing.splice(idx, 1);
    const renumbered = existing.map((c, i) => ({
      ...c,
      tela: i + 1,
    }));
    handleFieldChange('colors', renumbered);
  };

  // Drag & drop state for reordering colors in the preview
  const [draggedColorIndex, setDraggedColorIndex] = useState<number | null>(null);
  const [dragOverColorIndex, setDragOverColorIndex] = useState<number | null>(null);

  const handleReorderColors = (sourceIdx: number, targetIdx: number) => {
    if (mutationInProgressRef.current) return;
    if (sourceIdx === targetIdx || sourceIdx < 0 || targetIdx < 0) return;
    const colors = [...(currentFicha.colors || [])];
    if (sourceIdx >= colors.length || targetIdx >= colors.length) return;
    const [moved] = colors.splice(sourceIdx, 1);
    colors.splice(targetIdx, 0, moved);
    const updated = colors.map((c, i) => ({
      ...c,
      tela: i + 1,
    }));
    handleFieldChange('colors', updated);
    onShowToast(`Ordem alterada: ${moved.name || 'Cor'} movida para a Tela ${String(targetIdx + 1).padStart(2, '0')}`);
  };

  const handleDragStart = (e: React.DragEvent, idx: number) => {
    if (mutationInProgressRef.current) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', String(idx));
    e.dataTransfer.effectAllowed = 'move';
    setDraggedColorIndex(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColorIndex !== idx) {
      setDragOverColorIndex(idx);
    }
  };

  const handleDragLeave = (idx: number) => {
    if (dragOverColorIndex === idx) {
      setDragOverColorIndex(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    const sourceData = e.dataTransfer.getData('text/plain');
    const sourceIdx = draggedColorIndex !== null ? draggedColorIndex : parseInt(sourceData, 10);
    if (!isNaN(sourceIdx) && sourceIdx !== targetIdx) {
      handleReorderColors(sourceIdx, targetIdx);
    }
    setDraggedColorIndex(null);
    setDragOverColorIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedColorIndex(null);
    setDragOverColorIndex(null);
  };

  // Delete ficha confirmation
  const handleConfirmDelete = async () => {
    if (mutationInProgressRef.current || !onDeleteFicha) return;
    mutationInProgressRef.current = true;
    setIsDeleting(true);
    try {
      await onDeleteFicha(currentFicha.id);
      setIsDeleteModalOpen(false);
      onShowToast(`Ficha ${String(activeCarouselIndex + 1).padStart(2, '0')} da referência ${referenceLabel} excluída.`);
    } catch (error) {
      onShowToast(actionErrorMessage(error, 'Erro ao excluir ficha.'), 'error');
    } finally {
      mutationInProgressRef.current = false;
      setIsDeleting(false);
    }
  };

  // Save ficha to server
  const handleSave = async () => {
    if (mutationInProgressRef.current) return;
    mutationInProgressRef.current = true;
    setIsSaving(true);
    try {
      const feedback = await onSaveFicha(currentFicha);
      onShowToast(feedback?.message || `Referência ${referenceLabel} ${mode === 'create' ? 'criada' : 'salva'} na biblioteca com ${totalFichasCount} ${totalFichasCount === 1 ? 'ficha' : 'fichas'}!`, feedback?.type || 'success');
    } catch (error) {
      onShowToast(actionErrorMessage(error, 'Erro ao salvar a referência.'), 'error');
    } finally {
      mutationInProgressRef.current = false;
      setIsSaving(false);
    }
  };

  // Export PDF
  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      const blob = await exportReferencePdf(carouselList, activePrinterName);
      const filename = generateFichaFilename(currentFicha, 'pdf');
      downloadBlob(blob, filename);
      onShowToast(`PDF ${filename} gerado com ${carouselList.length} ${carouselList.length === 1 ? 'ficha' : 'fichas'} da referência.`);
    } catch (err: any) {
      onShowToast(err?.message || 'Falha ao exportar PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Export AI
  const handleExportAi = async () => {
    setIsExportingAi(true);
    try {
      const filename = generateFichaFilename(currentFicha, 'ai');
      const blob = await exportReferenceAi(carouselList, activePrinterName);
      downloadBlob(blob, filename);
      onShowToast(`${filename} gerado com ${carouselList.length} ${carouselList.length === 1 ? 'ficha' : 'fichas'} da referência.`);
    } catch (err: any) {
      onShowToast(err?.message || 'Falha ao exportar arquivo .AI.', 'error');
    } finally {
      setIsExportingAi(false);
    }
  };

  const isSublimation = currentFicha.type === 'sublimation';
  const grade = currentFicha.grade || GRADE_OPTIONS[0];

  return (
    <div
      aria-busy={isMutating}
      className={`ficha-editor h-full flex flex-col overflow-hidden max-w-full animate-in fade-in duration-200 ${
        isFullscreen ? 'is-fullscreen fixed inset-0 z-50 bg-[#F7F9F8] dark:bg-[#101010] p-4 overflow-y-auto max-w-none' : ''
      }`}
    >
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1 mb-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {mode === 'create' ? 'Criar referência' : 'Editar ficha'}
          </h1>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Referência {referenceLabel}</span>
        </div>
        {onGoToLibrary && (
          <button
            type="button"
            onClick={onGoToLibrary}
            disabled={isMutating}
            className="flex items-center gap-1 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 disabled:opacity-50 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Voltar à biblioteca
          </button>
        )}
      </div>

      {/* Top action and navigation bar */}
      <div className="ficha-editor-toolbar shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-transparent mb-2">
        <div className="ficha-toolbar-actions flex items-center gap-2 flex-wrap">
          {/* Ficha Indicator */}
          <div className="ficha-toolbar-indicator flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 rounded-xl border border-zinc-200/70 dark:border-zinc-700/70 text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200 shadow-2xs">
            <Layers className="w-3.5 h-3.5 text-zinc-900" />
            <span>
              Ficha {String(activeCarouselIndex + 1).padStart(2, '0')} de {String(Math.max(1, carouselList.length)).padStart(2, '0')}
            </span>
          </div>

          {/* Quick Buttons */}
          <button
            type="button"
            onClick={onNewFicha}
            disabled={isMutating}
            className="ficha-toolbar-new px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            title="Criar uma nova ficha nesta referência copiando os dados da primeira ficha"
          >
            <FilePlus className="w-3.5 h-3.5 text-zinc-900" />
            <span>Nova Ficha</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateCombination}
            disabled={isMutating}
            className="ficha-toolbar-copy px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            title="Duplicar a ficha atual para outra combinação de cores nesta referência"
          >
            <Copy className="w-3.5 h-3.5 text-zinc-900" />
            <span>Outra Combinação</span>
          </button>

          <button
            type="button"
            onClick={onToggleSublimation}
            disabled={isMutating}
            className={`ficha-toolbar-process px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
              isSublimation
                ? 'bg-black text-white border-zinc-700'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
            }`} aria-pressed={(isSublimation)}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isSublimation ? 'Sublimação Ativa' : 'Mudar p/ Sublimação'}</span>
          </button>

          {/* Excluir Ficha Button */}
          <button
            type="button"
            id="delete-ficha-btn"
            aria-label="Excluir Ficha"
            onClick={() => setIsDeleteModalOpen(true)}
            disabled={isMutating || !onDeleteFicha}
            className="ficha-toolbar-delete px-3 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-400/60 bg-zinc-50/60 dark:bg-black/30 hover:bg-zinc-100 dark:hover:bg-black/50 text-xs font-semibold text-zinc-900 dark:text-zinc-200 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            title="Excluir somente a ficha atual desta referência"
          >
            <Trash2 className="w-3.5 h-3.5 text-zinc-900" />
            <span>Excluir Ficha</span>
          </button>
        </div>

        {/* View / Zoom Controls & Primary Action Buttons */}
        <div className="ficha-toolbar-view flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setScaleMode('fit');
              setZoomScale(autoFitScale);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              scaleMode === 'fit'
                ? 'bg-zinc-50 dark:bg-black/60 text-zinc-900 dark:text-zinc-200 font-bold ring-1 ring-zinc-700/30'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
            title={isMobilePreview ? 'Mostrar a ficha inteira em 95% da caixa, sem cortes' : 'Ajustar a ficha central e as prévias completas, sem cortes'} aria-pressed={(scaleMode === 'fit')}
          >
            {isMobilePreview ? 'Ajustar (95%)' : 'Ajustar (98%)'}
          </button>
          <button
            type="button"
            onClick={() => {
              setScaleMode('100');
              setZoomScale(1.0);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              scaleMode === '100'
                ? 'bg-zinc-50 dark:bg-black/60 text-zinc-900 dark:text-zinc-200 font-bold ring-1 ring-zinc-700/30'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
            title="Visualizar em tamanho real 100% A4" aria-pressed={(scaleMode === '100')}
          >
            100% A4
          </button>

          <button
            type="button"
            onClick={() => {
              setScaleMode('custom');
              setZoomScale(Math.max(0.25, Number((currentScale - 0.05).toFixed(2))));
            }}
            className="p-1.5 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            title="Diminuir zoom"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono text-zinc-700 dark:text-zinc-300 font-bold w-10 text-center">
            {Math.round(currentScale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => {
              setScaleMode('custom');
              setZoomScale(Math.min(2.0, Number((currentScale + 0.05).toFixed(2))));
            }}
            className="p-1.5 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            title="Aumentar zoom"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 ml-1 cursor-pointer"
            title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Primary Action Buttons: Save, PDF, AI (all standard with clean white background) */}
          <div className="ficha-toolbar-exports flex items-center gap-1.5 ml-2">
            <button
              type="button"
              id="save-ficha-btn"
              title="Salvar a referência na Biblioteca e gravar o arquivo .ai na pasta selecionada"
              onClick={handleSave}
              disabled={isMutating}
              className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-xs font-bold flex items-center gap-1.5 shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
              <span>{isSaving ? 'Salvando...' : 'Salvar'}</span>
            </button>

            <button
              type="button"
              id="export-ficha-pdf-btn"
              title="Baixar todas as fichas desta referência em um PDF, uma ficha por página A4"
              onClick={handleExportPdf}
              disabled={isMutating || isExportingPdf}
              className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-xs font-bold flex items-center gap-1.5 shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-900" />
              <span>{isExportingPdf ? 'Gerando...' : 'Baixar PDF'}</span>
            </button>

            <button
              type="button"
              id="export-ficha-ai-btn"
              title="Baixar todas as fichas desta referência em um arquivo AI legado"
              onClick={handleExportAi}
              disabled={isMutating || isExportingAi}
              className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-xs font-bold flex items-center gap-1.5 shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-900" />
              <span>{isExportingAi ? 'Gerando...' : '.AI'}</span>
            </button>
          </div>
        </div>
      </div>

      {folderPanel}

      {/* Main split view: Inputs / Form (Left, compact) & Real A4 Sheet Live Stage (Right, expanded) */}
      <div inert={isMutating} className="ficha-editor-split flex-1 flex flex-col lg:flex-row gap-3 items-stretch min-h-0 overflow-hidden">
        {/* Left Form: Field editing (compact width, no wasted space) */}
        <div className="ficha-editor-form w-full lg:w-[310px] xl:w-[330px] shrink-0 h-full overflow-y-auto no-scrollbar space-y-3 pr-1 pb-4">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 shadow-xs space-y-3.5">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 pb-2 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <span>Dados da Ficha</span>
              <span className="text-xs font-normal text-zinc-400">
                {isSublimation ? 'Sublimação' : 'Silk / Serigrafia'}
              </span>
            </h2>

            {/* Código e Item */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ficha-code" className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Código / Ref
                </label>
                <input
                  id="ficha-code"
                  type="text"
                  value={currentFicha.code || ''}
                  onChange={e => handleFieldChange('code', e.target.value)}
                  placeholder="Ex: 50.123"
                  aria-describedby={totalFichasCount > 1 ? 'ficha-code-hint' : undefined}
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-zinc-700 font-bold text-zinc-900 dark:text-zinc-100"
                />
                {totalFichasCount > 1 && (
                  <p id="ficha-code-hint" className="mt-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                    O código identifica a referência inteira e será atualizado nas {totalFichasCount} fichas.
                  </p>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Localização / Item
                </label>
                <input
                  type="text"
                  value={currentFicha.placement || ''}
                  onChange={e => handleFieldChange('placement', e.target.value)}
                  placeholder="Ex: FRENTE LOCALIZADA"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-zinc-700 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            {/* Combinação e Fundo */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Combinação
                </label>
                <input
                  type="text"
                  value={currentFicha.combination || ''}
                  onChange={e => handleFieldChange('combination', e.target.value)}
                  placeholder="Ex: Fundo 1/Combinação 1"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Fundo
                </label>
                <input
                  type="text"
                  value={currentFicha.background || ''}
                  onChange={e => handleFieldChange('background', e.target.value)}
                  placeholder="Ex: Branco / Cru"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            {!isSublimation && (
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Observações
                </label>
                <textarea
                  value={currentFicha.observations || ''}
                  onChange={e => handleFieldChange('observations', e.target.value)}
                  maxLength={1500}
                  rows={3}
                  placeholder="Instruções e detalhes da estampa"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100 resize-y"
                />
              </div>
            )}

            {/* Desenhista e Modelista */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ficha-designer" className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Desenhista
                </label>
                <input
                  id="ficha-designer"
                  type="text"
                  value={currentFicha.designer || ''}
                  onChange={e => handleFieldChange('designer', e.target.value)}
                  placeholder="Ex: Henrique"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Modelista
                </label>
                <input
                  type="text"
                  value={currentFicha.patternMaker || ''}
                  onChange={e => handleFieldChange('patternMaker', e.target.value)}
                  placeholder="Ex: Amanda"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            {/* Preço e Tecido */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Preço
                </label>
                <input
                  type="text"
                  value={currentFicha.price || ''}
                  onChange={e => handleFieldChange('price', e.target.value)}
                  placeholder="Ex: R$ 12,50"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label htmlFor="ficha-fabric" className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Tecido
                </label>
                <input
                  id="ficha-fabric"
                  type="text"
                  value={currentFicha.fabric || ''}
                  onChange={e => handleFieldChange('fabric', e.target.value)}
                  placeholder="Ex: Meia Malha 30.1"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            {/* Print specifications */}
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
              <h3 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
                Especificações Técnicas
              </h3>

              <div>
                <label htmlFor="ficha-grade" className="block text-[10px] font-bold text-zinc-400">Grade</label>
                <div className="relative">
                  <select
                    id="ficha-grade"
                    value={grade}
                    onChange={e => handleFieldChange('grade', e.target.value)}
                    disabled={isMutating}
                    className="w-full appearance-none pl-2 pr-8 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100"
                  >
                    {!GRADE_OPTIONS.includes(grade) && <option value={grade}>{grade}</option>}
                    {GRADE_OPTIONS.map(value => <option key={value} value={value}>{value}</option>)}
                  </select>
                  <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400">Máquina</label>
                  <input
                    type="text"
                    value={currentFicha.machine || 'Silemar'}
                    onChange={e => handleFieldChange('machine', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400">Ponto</label>
                  <input
                    type="text"
                    value={currentFicha.point || 'Redondo'}
                    onChange={e => handleFieldChange('point', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400">Ângulo</label>
                  <input
                    type="text"
                    value={currentFicha.angle || '67,5°'}
                    onChange={e => handleFieldChange('angle', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400">Linhas/cm</label>
                  <input
                    type="text"
                    value={currentFicha.lines || '19,5'}
                    onChange={e => handleFieldChange('lines', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400">Produção</label>
                  <input
                    type="text"
                    value={currentFicha.production || 'Padrão'}
                    onChange={e => handleFieldChange('production', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            </div>

            {/* Image upload and clipboard paste target */}
            <div
              tabIndex={0}
              onPaste={handleImagePaste}
              className="pt-2 border-t border-zinc-100 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-700 rounded-lg"
              aria-label="Amostra da estampa: selecione esta área e cole um print com Ctrl+V"
            >
              <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1.5">
                {isSublimation ? 'Amostra da Estampa' : 'Arte / Peça'}
              </label>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageUpload}
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2 transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-zinc-900" />
                  <span>{currentFicha.imageData ? 'Substituir Imagem' : 'Anexar Imagem'}</span>
                </button>
                {currentFicha.imageData && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="p-2 text-zinc-400 hover:text-zinc-900 rounded-xl cursor-pointer"
                    title="Remover imagem"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                Selecione esta área e cole um print com Ctrl+V.
              </p>
            </div>

            {!isSublimation && (
              <div
                tabIndex={0}
                onPaste={event => handleImagePaste(event, 'closeup')}
                className="pt-2 border-t border-zinc-100 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-700 rounded-lg"
                aria-label="Close da estampa: selecione esta área e cole um print com Ctrl+V"
              >
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1.5">
                  Close Estampa
                </label>
                <input
                  type="file"
                  ref={closeupFileInputRef}
                  onChange={handleCloseupUpload}
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => closeupFileInputRef.current?.click()}
                    className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2 transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-zinc-900" />
                    <span>{currentFicha.closeupImageData ? 'Substituir Close' : 'Anexar Close'}</span>
                  </button>
                  {currentFicha.closeupImageData && (
                    <button type="button" onClick={handleRemoveCloseup} className="p-2 text-zinc-400 hover:text-zinc-900 rounded-xl cursor-pointer" title="Remover close">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Selecione esta área e cole um print com Ctrl+V.
                </p>
              </div>
            )}

            {/* Color Swatches list in form */}
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase text-zinc-500">
                  Cores da Ficha ({currentFicha.colors?.length || 0})
                </label>
                <button
                  type="button"
                  onClick={() => openColorPicker()}
                  className="px-2.5 py-1 rounded-lg bg-zinc-50 dark:bg-black/50 text-zinc-900 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1 hover:bg-zinc-100 transition cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Adicionar do Catálogo</span>
                </button>
              </div>

              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                {(currentFicha.colors || []).map((c, idx) => (
                  <div
                    key={idx}
                    role="button"
                    tabIndex={0}
                    onClick={() => openColorPicker(idx)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openColorPicker(idx);
                      }
                    }}
                    className="p-2 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-between gap-2 cursor-pointer hover:border-zinc-700 hover:bg-zinc-50/50 dark:hover:bg-black/20 transition"
                    title="Clique em qualquer parte para editar esta cor"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-mono font-bold text-zinc-400 dark:text-zinc-500 w-4 text-center shrink-0">
                        {String(c.tela ?? (idx + 1)).padStart(2, '0')}
                      </span>
                      <div
                        className="w-5 h-5 rounded-md border border-black/20 shrink-0 shadow-2xs"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {c.name}
                      </span>
                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate" title={c.reference}>
                        {c.reference}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={event => {
                          event.stopPropagation();
                          openComplementEditor(idx);
                        }}
                        onKeyDown={event => event.stopPropagation()}
                        className="text-[10px] font-bold text-zinc-900 hover:text-zinc-900 max-w-24 truncate cursor-pointer"
                        title={c.complement || 'Adicionar acabamento à cor'}
                      >
                        {c.complement || '+ Acabamento'}
                      </button>
                      <button
                        type="button"
                        onClick={event => {
                          event.stopPropagation();
                          handleRemoveColor(idx);
                        }}
                        className="p-1 text-zinc-400 hover:text-zinc-900 cursor-pointer transition"
                        title="Remover cor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live A4 stage with circular navigation and flat adjacent sheets. */}
        <div aria-label="Visualização da ficha" className="ficha-editor-stage flex-1 h-full min-w-0 flex flex-col relative bg-zinc-200/60 dark:bg-zinc-950/80 rounded-2xl border border-zinc-300 dark:border-zinc-800/80 overflow-hidden select-none"
          style={{ '--ficha-mobile-aspect': `${SHEET_WIDTH} / ${sheetHeight}` } as React.CSSProperties}>
          {/* Lateral Navigation Arrow - LEFT (Always active on both sides) */}
          <button
            type="button"
            onClick={() => handleNavigateCarousel(prevIndex, -1)}
            disabled={isMutating || totalFichasCount < 2}
            className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-40 w-13 h-13 rounded-full flex items-center justify-center shadow-2xl transition-all duration-200 cursor-pointer border bg-white/95 dark:bg-zinc-900/95 border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-black hover:text-white hover:border-zinc-700 hover:scale-110 active:scale-95"
            title={`Ficha Anterior: ${prevFicha.code || 'REF'} (${String(prevIndex + 1).padStart(2, '0')}/${String(
              carouselList.length
            ).padStart(2, '0')}) (Seta ←)`}
            aria-label="Ficha Anterior"
          >
            <ChevronLeft className="w-8 h-8" />
          </button>

          {/* Lateral Navigation Arrow - RIGHT (Always active on both sides) */}
          <button
            type="button"
            onClick={() => handleNavigateCarousel(nextIndex, 1)}
            disabled={isMutating || totalFichasCount < 2}
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-40 w-13 h-13 rounded-full flex items-center justify-center shadow-2xl transition-all duration-200 cursor-pointer border bg-white/95 dark:bg-zinc-900/95 border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-black hover:text-white hover:border-zinc-700 hover:scale-110 active:scale-95"
            title={`Próxima Ficha: ${nextFicha.code || 'REF'} (${String(nextIndex + 1).padStart(2, '0')}/${String(
              carouselList.length
            ).padStart(2, '0')}) (Seta →)`}
            aria-label="Próxima Ficha"
          >
            <ChevronRight className="w-8 h-8" />
          </button>

          {/* Stage Viewport */}
          <div
            ref={stageViewportRef}
            className={`flex-1 w-full h-full flex items-center-safe justify-center-safe relative p-1 sm:p-2 ${
              scaleMode === 'fit' ? 'overflow-hidden' : 'overflow-auto no-scrollbar'
            }`}
          >
            {/* Mobile reserves the current sheet only; desktop includes both sides. */}
            <div
              className="ficha-carousel-box relative flex items-center justify-center shrink-0"
              style={{
                width: `${previewWidth * currentScale}px`,
                height: `${visiblePreviewHeight * currentScale}px`,
              }}
            >
              {/* Scaled Anchor containing Main Ficha + Lateral Previews */}
              <div
                ref={carousel.anchorRef}
                className="ficha-orbit relative flex flex-col items-center shrink-0"
                style={{
                  width: `${SHEET_WIDTH}px`,
                  height: `${sheetHeight}px`,
                  zoom: isMobilePreview ? 1 : currentScale,
                  transform: isMobilePreview ? `scale(${currentScale})` : undefined,
                  ...carousel.style,
                }}
              >
                {/* Previous ficha at the left of the orbit. */}
                {totalFichasCount > 1 && <div
                  data-ficha-position="previous"
                  onClick={() => handleNavigateCarousel(prevIndex, -1)}
                  role="button" tabIndex={isMutating ? -1 : 0} aria-disabled={isMutating} aria-label="Selecionar ficha anterior"
                  onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleNavigateCarousel(prevIndex, -1); } }}
                  className="ficha-orbit-slot ficha-orbit-previous cursor-pointer group/prev select-none"
                  title={`Clique para selecionar Ficha Anterior: ${prevFicha.code || 'REF'} (Seta ←)`}
                >
                  <div className="mb-2 px-3.5 py-1 rounded-full bg-zinc-800/85 text-white text-[11px] font-bold shadow-md flex items-center gap-1.5 backdrop-blur-xs group-hover/prev:bg-black transition-colors shrink-0">
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Ficha Anterior ({String(prevIndex + 1).padStart(2, '0')}) · 70%</span>
                  </div>
                  <div className="ficha-orbit-paper pointer-events-none rounded-2xl ring-1 ring-black/10 dark:ring-white/10 w-[794px]">
                    <A4SheetPreview
                      ficha={prevFicha}
                      isEditable={false}
                      activePrinterName={activePrinterName}
                      activeCarouselIndex={prevIndex}
                      totalFichas={carouselList.length}
                    />
                  </div>
                </div>}

                {/* The central ficha stays editable after the transition. */}
                <div
                  data-ficha-position="current"
                  className="ficha-orbit-slot ficha-orbit-current justify-start"
                >
                  <div id="live-a4-sheet" className="ficha-orbit-paper relative shrink-0 rounded-[24px] overflow-hidden ring-2 ring-zinc-700/25 w-[794px]">
                    <A4SheetPreview
                      ficha={currentFicha}
                      isEditable={!isMutating}
                      activePrinterName={activePrinterName}
                      activeCarouselIndex={activeCarouselIndex}
                      totalFichas={carouselList.length}
                      onNavigatePrev={!isMutating && totalFichasCount > 1 ? () => handleNavigateCarousel(prevIndex, -1) : undefined}
                      onNavigateNext={!isMutating && totalFichasCount > 1 ? () => handleNavigateCarousel(nextIndex, 1) : undefined}
                      onAddColorClick={() => openColorPicker()}
                      onColorClick={openColorPicker}
                      onComplementClick={openComplementEditor}
                      onRemoveColor={handleRemoveColor}
                      onImageUploadClick={() => fileInputRef.current?.click()}
                      onImagePaste={handleImagePaste}
                      onCloseupUploadClick={() => closeupFileInputRef.current?.click()}
                      onCloseupPaste={event => handleImagePaste(event, 'closeup')}
                      onTogglePantones={() =>
                        handleFieldChange('pantonesEnabled', currentFicha.pantonesEnabled === false ? true : false)
                      }
                      draggedColorIndex={draggedColorIndex}
                      dragOverColorIndex={dragOverColorIndex}
                      onDragStart={handleDragStart}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onDragEnd={handleDragEnd}
                    />
                  </div>
                </div>

                {/* Next ficha at the right of the orbit. */}
                {totalFichasCount > 1 && <div
                  data-ficha-position="next"
                  onClick={() => handleNavigateCarousel(nextIndex, 1)}
                  role="button" tabIndex={isMutating ? -1 : 0} aria-disabled={isMutating} aria-label="Selecionar próxima ficha"
                  onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleNavigateCarousel(nextIndex, 1); } }}
                  className="ficha-orbit-slot ficha-orbit-next cursor-pointer group/next select-none"
                  title={`Clique para selecionar Próxima Ficha: ${nextFicha.code || 'REF'} (Seta →)`}
                >
                  <div className="mb-2 px-3.5 py-1 rounded-full bg-zinc-800/85 text-white text-[11px] font-bold shadow-md flex items-center gap-1.5 backdrop-blur-xs group-hover/next:bg-black transition-colors shrink-0">
                    <span>Próxima Ficha ({String(nextIndex + 1).padStart(2, '0')}) · 70%</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                  <div className="ficha-orbit-paper pointer-events-none rounded-2xl ring-1 ring-black/10 dark:ring-white/10 w-[794px]">
                    <A4SheetPreview
                      ficha={nextFicha}
                      isEditable={false}
                      activePrinterName={activePrinterName}
                      activeCarouselIndex={nextIndex}
                      totalFichas={carouselList.length}
                    />
                  </div>
                </div>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Ficha Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-ficha-title" className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-black/60 text-zinc-900 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 id="delete-ficha-title" className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Excluir Ficha Técnica
                </h3>
                <p className="text-xs text-zinc-500">
                  Esta ação não poderá ser desfeita.
                </p>
              </div>
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-800/50 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700/60 text-xs flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-500">Referência / Código:</span>
                <span className="font-bold text-zinc-800 dark:text-zinc-200">{currentFicha.code || 'Sem código'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Combinação:</span>
                <span className="font-bold text-zinc-800 dark:text-zinc-200">{currentFicha.combination || 'Única'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Localização:</span>
                <span className="font-bold text-zinc-800 dark:text-zinc-200">{currentFicha.placement || 'Frente'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Total de cores:</span>
                <span className="font-bold text-zinc-800 dark:text-zinc-200">{currentFicha.colors?.length || 0}</span>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Excluir somente a ficha {String(activeCarouselIndex + 1).padStart(2, '0')} desta referência?
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isMutating}
                className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                id="confirm-delete-ficha-btn"
                onClick={handleConfirmDelete}
                disabled={isMutating || !onDeleteFicha}
                className="px-4 py-2 rounded-xl bg-black hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Excluindo...' : 'Sim, Excluir Ficha'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Catalog Color Picker Modal */}
      <FichaColorPickerModal
        isOpen={isColorPickerOpen}
        onClose={() => {
          setIsColorPickerOpen(false);
          setEditingColorIndex(null);
        }}
        onSelectColor={handleAddColor}
        palettes={palettes}
        printerOverrides={printerOverrides}
        activePrinterId={activePrinterId}
        title={editingColorIndex === null ? 'Selecionar Cor do Catálogo' : 'Substituir Cor da Ficha'}
      />

      {editingComplementIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setEditingComplementIndex(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ficha-complement-title"
            className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 p-5 shadow-2xl text-zinc-900 dark:text-zinc-100"
            onKeyDown={event => {
              if (event.key === 'Escape') setEditingComplementIndex(null);
            }}
          >
            <h2 id="ficha-complement-title" className="text-base font-bold">
              Acabamento · Tela {String(currentFicha.colors?.[editingComplementIndex]?.tela ?? editingComplementIndex + 1).padStart(2, '0')}
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Selecione um ou mais acabamentos ou escreva outro complemento.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {COMPLEMENT_PRESETS.map(preset => {
                const selected = complementDraft.split(/\s*·\s*/).includes(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setComplementDraft(value => {
                      const items = value.split(/\s*·\s*/).filter(Boolean);
                      return (items.includes(preset)
                        ? items.filter(item => item !== preset)
                        : [...items, preset]
                      ).join(' · ').slice(0, 90);
                    })}
                    className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition ${selected
                      ? 'bg-black border-zinc-700 text-white'
                      : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-700 text-zinc-700 dark:text-zinc-200'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            <label htmlFor="ficha-complement-input" className="block mt-5 text-xs font-bold text-zinc-600 dark:text-zinc-300">Complemento da cor</label>
            <input
              id="ficha-complement-input"
              value={complementDraft}
              onChange={event => setComplementDraft(event.target.value.slice(0, 90))}
              maxLength={90}
              placeholder="Ex.: marca d'água, floco, relevo..."
              autoFocus
              className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-700"
            />
            <div className="mt-5 flex justify-between gap-2">
              <button type="button" onClick={() => setComplementDraft('')} className="px-3 py-2 text-sm text-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg cursor-pointer">Limpar</button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditingComplementIndex(null)} className="px-3 py-2 text-sm text-zinc-600 dark:text-zinc-300 cursor-pointer">Cancelar</button>
                <button type="button" onClick={saveComplement} className="px-4 py-2 text-sm font-bold text-white bg-black hover:bg-black rounded-xl cursor-pointer">Salvar acabamento</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
