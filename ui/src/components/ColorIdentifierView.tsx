import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Upload,
  Camera,
  Pipette,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  FilePlus2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  Layers,
} from 'lucide-react';
import { Palette, FichaColor } from '../types';
import {
  extractColorsFromCanvas,
  buildCatalogEntries,
  findClosestColor,
  hexToRgb,
  rgbToHex,
  type CatalogColorEntry,
} from '../utils/colorUtils';
import { isIdentifierImageFile, isPsdFile, readIdentifierImage, type SpotColor } from '../utils/identifierImage';
import { inferChannelComplement, renumberTelas } from '../utils/identifierWorkflow';
import { LiveColorCamera } from './LiveColorCamera';

interface Props {
  palettes: Palette[];
  printerOverrides: Record<string, string>;
  realPrinterOverrides?: Record<string, string>;
  activePrinterName: string;
  activePrinterId?: string;
  onSendToFicha: (colors: FichaColor[], imageData: string | null) => void;
  onShowToast: (msg: string) => void;
}

interface IdentifiedColorItem {
  id: string;
  sampledHex: string;
  matchedName: string;
  matchedRef: string;
  matchedHex: string;
  paletteTitle: string;
  similarity: number;
  tela: number;
  sourceName?: string;
  source?: 'image' | 'camera';
}

const MAX_IDENTIFIED_COLORS = 14;
const LIVE_CAMERA_PROFILE_NAME = 'Cores Reais';
const EMPTY_PRINTER_OVERRIDES: Record<string, string> = {};

type ExtractedColor = { r: number; g: number; b: number; hex: string; sourceName?: string };

function matchToCatalog(extracted: ExtractedColor[], catalog: CatalogColorEntry[], uniqueMatches: boolean): IdentifiedColorItem[] {
  const usedMatches = new Set<string>();
  return extracted.slice(0, MAX_IDENTIFIED_COLORS).flatMap((color, index) => {
    const match = findClosestColor(color, catalog, usedMatches);
    if (!match) return [];
    if (uniqueMatches) usedMatches.add(`${match.reference} · ${match.paletteTitle}`);
    return [{
      id: `id-${Math.random().toString(36).substring(2, 9)}`,
      sampledHex: color.hex,
      matchedName: match.name,
      matchedRef: match.reference,
      matchedHex: match.hex,
      paletteTitle: match.paletteTitle,
      similarity: match.similarity,
      tela: index + 1,
      sourceName: color.sourceName,
    }];
  });
}

function spotCandidates(colors: SpotColor[]): ExtractedColor[] {
  return colors.map(color => ({ ...hexToRgb(color.hex), hex: color.hex, sourceName: color.name }));
}

export const ColorIdentifierView: React.FC<Props> = ({
  palettes,
  printerOverrides,
  realPrinterOverrides = EMPTY_PRINTER_OVERRIDES,
  activePrinterName,
  activePrinterId = 'cores-digitais',
  onSendToFicha,
  onShowToast,
}) => {
  const [isCameraMode, setIsCameraMode] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isEyedropperActive, setIsEyedropperActive] = useState(false);
  const [colorCount, setColorCount] = useState(6);
  const [identifiedColors, setIdentifiedColors] = useState<IdentifiedColorItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [isPsd, setIsPsd] = useState(false);
  const [photoshopFormat, setPhotoshopFormat] = useState<'PSD' | 'PSB' | null>(null);
  const [spotColors, setSpotColors] = useState<SpotColor[]>([]);
  const [hoverColor, setHoverColor] = useState<string | null>(null);
  const [hoverMatch, setHoverMatch] = useState<{
    name: string;
    reference: string;
    paletteTitle: string;
    similarity: number;
  } | null>(null);
  const [loupePos, setLoupePos] = useState<{
    containerX: number;
    containerY: number;
    containerWidth: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadRequestRef = useRef(0);

  // Catalog prepared for matching
  const catalog = useMemo(() => {
    return buildCatalogEntries(palettes, printerOverrides, activePrinterId);
  }, [palettes, printerOverrides, activePrinterId]);

  const cameraCatalog = useMemo(() => {
    return buildCatalogEntries(palettes, realPrinterOverrides, 'cores-reais');
  }, [palettes, realPrinterOverrides]);

  const loadFile = useCallback(async (file: File, pasted = false) => {
    setIsCameraMode(false);
    const request = ++loadRequestRef.current;
    setIsLoadingImage(true);
    try {
      const result = await readIdentifierImage(file);
      if (request !== loadRequestRef.current) return;
      setImageSrc(result.src);
      setIsPsd(result.isPsd);
      setPhotoshopFormat(result.format);
      setSpotColors(result.spotColors);
      setZoom(1);
      setIsEyedropperActive(false);
      setLoupePos(null);
      setHoverColor(null);
      setHoverMatch(null);
      imageRef.current = null;
      const matched = result.isPsd ? matchToCatalog(spotCandidates(result.spotColors), catalog, false) : [];
      setIdentifiedColors(matched);
      if (result.isPsd) {
        onShowToast(result.spotColors.length
          ? `${result.format} carregado: ${result.spotColors.length} canais spot, ${matched.length} cores aproximadas da cartela.${result.spotColors.length > MAX_IDENTIFIED_COLORS ? ' Mostrando as primeiras 14.' : ''}`
          : `Imagem do ${result.format} carregada, mas nenhum canal spot foi encontrado.`);
      } else if (pasted) {
        onShowToast('Imagem colada da área de transferência!');
      }
    } catch (error) {
      if (request === loadRequestRef.current) {
        onShowToast(error instanceof Error ? error.message : 'Não foi possível abrir este arquivo.');
      }
    } finally {
      if (request === loadRequestRef.current) setIsLoadingImage(false);
    }
  }, [catalog, onShowToast]);

  // File upload input
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    void loadFile(file);
  };

  // Drag and drop
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files || []);
    const file = files.find(isPsdFile) || files.find(isIdentifierImageFile) || files[0];
    if (file) void loadFile(file);
  };

  // Paste from clipboard (Ctrl+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const clipboard = e.clipboardData;
      if (!clipboard) return;
      const files = [
        ...Array.from(clipboard.files),
        ...Array.from(clipboard.items).map(item => item.getAsFile()).filter((file): file is File => file !== null),
      ];
      const file = files.find(isPsdFile) || files.find(isIdentifierImageFile);
      if (!file) return;
      e.preventDefault();
      void loadFile(file, true);
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [loadFile]);

  // Redraw canvas when image or zoom changes
  useEffect(() => {
    if (!imageSrc) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      }
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Automated color extraction
  const handleExtractColors = () => {
    if (isPsd && !spotColors.length) {
      onShowToast('Este PSD não tem canais spot para identificar.');
      return;
    }
    if (!isPsd && !imageRef.current) return;
    setIsProcessing(true);

    setTimeout(() => {
      try {
        const extracted = isPsd
          ? spotCandidates(spotColors)
          : extractColorsFromCanvas(imageRef.current!, colorCount).slice(0, MAX_IDENTIFIED_COLORS);
        const matchedList = matchToCatalog(extracted, catalog, !isPsd);

        setIdentifiedColors(matchedList);
        onShowToast(`${matchedList.length} cores identificadas com sucesso!`);
      } catch {
        onShowToast('Erro ao processar cores da estampa.');
      } finally {
        setIsProcessing(false);
      }
    }, 50);
  };

  // Add sampled color to the list with next screen (tela) assignment
  const addSampledColor = (r: number, g: number, b: number, customHex?: string, source: 'image' | 'camera' = 'image') => {
    if (identifiedColors.length >= MAX_IDENTIFIED_COLORS) {
      onShowToast('Limite de 14 cores atingido. Remova uma cor para adicionar outra.');
      return;
    }

    const hex = customHex || rgbToHex(r, g, b);
    const match = findClosestColor({ r, g, b }, source === 'camera' ? cameraCatalog : catalog);
    if (match) {
      let assignedTela = 1;
      setIdentifiedColors(prev => {
        if (prev.length >= MAX_IDENTIFIED_COLORS) return prev;
        const usedTelas = new Set(prev.map(c => c.tela));
        let nextTela = 1;
        while (usedTelas.has(nextTela)) {
          nextTela++;
        }
        assignedTela = nextTela;

        const newItem: IdentifiedColorItem = {
          id: `id-${Math.random().toString(36).substring(2, 9)}`,
          sampledHex: hex,
          matchedName: match.name,
          matchedRef: match.reference,
          matchedHex: match.hex,
          paletteTitle: match.paletteTitle,
          similarity: match.similarity,
          tela: nextTela,
          source,
        };

        return [...prev, newItem].sort((a, b) => a.tela - b.tela);
      });
      onShowToast(`Cor capturada: ${match.name} (${match.reference}) -> Tela ${String(assignedTela).padStart(2, '0')}!`);
    }
  };

  // Toggle Eyedropper mode
  const handleToggleEyedropper = () => {
    if (!imageSrc) {
      onShowToast('Carregue uma estampa primeiro para usar o conta-gotas.');
      return;
    }

    const next = !isEyedropperActive;
    setIsEyedropperActive(next);

    if (next) {
      onShowToast('Conta-gotas ativado! Passe o mouse sobre a imagem e clique na cor desejada.');
    } else {
      setLoupePos(null);
      setHoverColor(null);
      setHoverMatch(null);
      onShowToast('Conta-gotas desativado.');
    }
  };

  // Native EyeDropper API (Chromium)
  const hasNativeEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;
  const handleNativeEyeDropper = async () => {
    if (!hasNativeEyeDropper) return;
    try {
      // @ts-expect-error EyeDropper is a standard modern Chromium API
      const eyeDropper = new window.EyeDropper();
      const result = await eyeDropper.open();
      if (result && result.sRGBHex) {
        const rgb = hexToRgb(result.sRGBHex);
        addSampledColor(rgb.r, rgb.g, rgb.b, result.sRGBHex);
      }
    } catch {
      // User pressed ESC or cancelled
    }
  };

  // Canvas click Eyedropper
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    try {
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      addSampledColor(pixel[0], pixel[1], pixel[2]);
    } catch {
      onShowToast('Não foi possível capturar a cor neste ponto.');
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    try {
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);
      setHoverColor(hex);

      const match = findClosestColor({ r: pixel[0], g: pixel[1], b: pixel[2] }, catalog);
      if (match) {
        setHoverMatch(match);
      }

      // Container coordinates for the floating magnifier loupe
      if (canvasContainerRef.current) {
        const cRect = canvasContainerRef.current.getBoundingClientRect();
        setLoupePos({
          containerX: e.clientX - cRect.left,
          containerY: e.clientY - cRect.top,
          containerWidth: cRect.width,
        });
      }

      // Render pixel magnification on loupe canvas
      if (loupeCanvasRef.current) {
        const loupe = loupeCanvasRef.current;
        const lCtx = loupe.getContext('2d');
        if (lCtx) {
          lCtx.imageSmoothingEnabled = false;
          lCtx.clearRect(0, 0, loupe.width, loupe.height);

          const sampleSize = 11;
          const half = Math.floor(sampleSize / 2);
          lCtx.drawImage(
            canvas,
            x - half,
            y - half,
            sampleSize,
            sampleSize,
            0,
            0,
            loupe.width,
            loupe.height
          );

          // Draw center pixel reticle (white border + dark line)
          const cellW = loupe.width / sampleSize;
          const cellH = loupe.height / sampleSize;
          const cx = half * cellW;
          const cy = half * cellH;

          lCtx.strokeStyle = '#FFFFFF';
          lCtx.lineWidth = 1.5;
          lCtx.strokeRect(cx, cy, cellW, cellH);

          lCtx.strokeStyle = '#000000';
          lCtx.lineWidth = 0.75;
          lCtx.strokeRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleCanvasMouseLeave = () => {
    setHoverColor(null);
    setHoverMatch(null);
    setLoupePos(null);
  };

  // Set tela explicitly for a color (swapping if target is already used)
  const handleSetTela = (id: string, targetTela: number) => {
    setIdentifiedColors(prev => {
      const current = prev.find(item => item.id === id);
      if (!current || current.tela === targetTela) return prev;
      const oldTela = current.tela;

      // Check if another color already occupies targetTela
      const conflictItem = prev.find(item => item.id !== id && item.tela === targetTela);

      const updated = prev.map(item => {
        if (item.id === id) {
          return { ...item, tela: targetTela };
        }
        if (conflictItem && item.id === conflictItem.id) {
          // Swap telas to keep each screen uniquely allocated
          return { ...item, tela: oldTela };
        }
        return item;
      });

      // Sort by assigned tela ascending so visual list matches silk sequence
      return updated.sort((a, b) => a.tela - b.tela);
    });
  };

  // Renumber telas sequentially 1, 2, 3...
  const handleRenumberTelas = () => {
    setIdentifiedColors(prev => renumberTelas(prev));
    onShowToast('Telas renumeradas sequencialmente: 01, 02, 03...');
  };

  // Move color up (swaps with previous item and swaps their telas)
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    setIdentifiedColors(prev => {
      const copy = [...prev];
      const currentItem = copy[index];
      const prevItem = copy[index - 1];
      const currentTela = currentItem.tela;
      const prevTela = prevItem.tela;

      copy[index - 1] = { ...currentItem, tela: prevTela };
      copy[index] = { ...prevItem, tela: currentTela };
      return copy.sort((a, b) => a.tela - b.tela);
    });
  };

  // Move color down (swaps with next item and swaps their telas)
  const handleMoveDown = (index: number) => {
    if (index === identifiedColors.length - 1) return;
    setIdentifiedColors(prev => {
      const copy = [...prev];
      const currentItem = copy[index];
      const nextItem = copy[index + 1];
      const currentTela = currentItem.tela;
      const nextTela = nextItem.tela;

      copy[index + 1] = { ...currentItem, tela: nextTela };
      copy[index] = { ...nextItem, tela: currentTela };
      return copy.sort((a, b) => a.tela - b.tela);
    });
  };

  // Delete color
  const handleDeleteColor = (id: string) => {
    setIdentifiedColors(prev => renumberTelas(prev.filter(c => c.id !== id)));
  };

  // Send to technical sheet with assigned telas
  const handleSendToFicha = () => {
    if (identifiedColors.length === 0) {
      onShowToast('Nenhuma cor para enviar para a ficha.');
      return;
    }
    if (identifiedColors.length > MAX_IDENTIFIED_COLORS) {
      onShowToast('A ficha técnica aceita até 14 cores. Remova as excedentes antes de enviar.');
      return;
    }

    // Always sort by assigned tela before sending
    const sorted = [...identifiedColors].sort((a, b) => a.tela - b.tela);

    const fichaColors: FichaColor[] = sorted.map(c => ({
      name: c.matchedName,
      reference: c.matchedRef,
      hex: c.matchedHex,
      paletteTitle: c.paletteTitle,
      query: `${c.matchedRef} · ${c.paletteTitle}`,
      tela: c.tela,
      complement: inferChannelComplement(c.sourceName),
    }));

    onSendToFicha(fichaColors, isCameraMode || sorted.some(color => color.source === 'camera') ? null : imageSrc);
    onShowToast(`Nova ficha criada com ${fichaColors.length} cores. Preencha os dados e clique em Salvar.`);
  };

  const columnBreak = Math.ceil(identifiedColors.length / 2);
  const colorColumns = [identifiedColors.slice(0, columnBreak), identifiedColors.slice(columnBreak)];

  const renderColorItem = (item: IdentifiedColorItem, index: number) => (
    <div
      key={item.id}
      className="p-2 xl:p-1.5 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl border border-zinc-200 dark:border-zinc-700/60 space-y-1 xl:space-y-0.5"
    >
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 shrink-0">
          <div className="text-center">
            <div
              className="w-5 h-5 xl:w-4 xl:h-4 rounded-md shadow-inner border border-black/15"
              style={{ backgroundColor: item.sampledHex }}
              title={`Original extraída: ${item.sampledHex}`}
            />
            <span className="text-[8px] xl:text-[7px] text-zinc-400 uppercase font-semibold">Orig</span>
          </div>
          <span className="text-zinc-400 text-[10px]">→</span>
          <div className="text-center">
            <div
              className="w-5 h-5 xl:w-4 xl:h-4 rounded-md shadow-inner border border-black/15"
              style={{ backgroundColor: item.matchedHex }}
              title={`Pantone do catálogo: ${item.matchedHex}`}
            />
            <span className="text-[8px] xl:text-[7px] text-zinc-900 uppercase font-bold">Catál</span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <span className="font-bold text-[10px] text-zinc-900 dark:text-zinc-100 truncate">
              {item.matchedName}
            </span>
            <span className="px-1 rounded text-[8px] font-mono font-bold bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 shrink-0">
              {item.matchedRef}
            </span>
          </div>
          <p className="text-[9px] text-zinc-500 dark:text-zinc-400 truncate">
            {item.paletteTitle} · {item.matchedHex}
          </p>
          {item.sourceName && (
            <p className="text-[9px] text-zinc-900 dark:text-zinc-200 truncate" title={`Canal spot do ${photoshopFormat}: ${item.sourceName}`}>
              Canal {photoshopFormat}: {item.sourceName} · {item.sampledHex}
            </p>
          )}
          <div className="flex items-center gap-1 mt-0.5">
            <div className="w-12 bg-zinc-200 dark:bg-zinc-700 h-1 rounded-full overflow-hidden">
              <div className="bg-black h-full rounded-full" style={{ width: `${item.similarity}%` }} />
            </div>
            <span className="text-[8px] text-zinc-900 dark:text-zinc-200 font-semibold">
              {item.similarity}% precisão
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 shrink-0 bg-zinc-50 dark:bg-black/40 border border-zinc-300 dark:border-zinc-400/40 rounded-lg px-1.5 py-0.5 xl:py-0">
          <label
            htmlFor={`tela-select-${item.id}`}
            className="text-[8px] font-black uppercase text-zinc-900 dark:text-zinc-200"
          >
            TELA
          </label>
          <select
            id={`tela-select-${item.id}`}
            value={item.tela}
            onChange={e => handleSetTela(item.id, Number(e.target.value))}
            className="bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-400/50 rounded-md px-1 py-0.5 xl:py-0 text-[9px] font-black font-mono text-zinc-900 dark:text-zinc-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-zinc-700"
            title={`Definir para qual tela esta cor vai (${item.matchedName})`}
          >
            {Array.from({ length: Math.max(16, identifiedColors.length) }, (_, i) => i + 1).map(num => (
              <option key={num} value={num}>
                Tela {String(num).padStart(2, '0')}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => handleMoveUp(index)}
            className="p-1 xl:p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 disabled:opacity-20 transition"
            title="Mover tela para cima"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={index === identifiedColors.length - 1}
            onClick={() => handleMoveDown(index)}
            className="p-1 xl:p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 disabled:opacity-20 transition"
            title="Mover tela para baixo"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteColor(item.id)}
            className="p-1 xl:p-0.5 text-zinc-400 hover:text-zinc-900 transition"
            title="Remover cor"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="page-shell animate-in fade-in duration-200">
      <header className="page-heading">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100">
            Identificador de Cores
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Identifique cores de imagens ou ao vivo pela câmera e encontre a referência mais próxima no perfil{' '}
            <strong className="text-zinc-700 dark:text-zinc-300">{isCameraMode ? LIVE_CAMERA_PROFILE_NAME : activePrinterName}</strong>
          </p>
        </div>

        <div className="page-heading-actions">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".psd,.psb,image/vnd.adobe.photoshop,image/png,image/jpeg,image/webp"
            className="hidden"
          />
          <button
            type="button"
            id="upload-estampa-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoadingImage}
            className="px-3 py-1.5 rounded-xl bg-black hover:bg-black text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-xs disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isLoadingImage ? 'Abrindo arquivo...' : imageSrc ? 'Trocar Imagem/PSD/PSB' : 'Carregar Imagem/PSD/PSB'}</span>
          </button>

          <button
            type="button"
            id="toggle-live-camera-btn"
            aria-pressed={isCameraMode}
            onClick={() => {
              setIsCameraMode(value => !value);
              ++loadRequestRef.current;
              setIsLoadingImage(false);
              setIsEyedropperActive(false);
              setLoupePos(null);
              setHoverColor(null);
              setHoverMatch(null);
            }}
            className={`min-h-11 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition border ${isCameraMode ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900' : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700'}`}
          >
            <Camera className="w-4 h-4" />
            {isCameraMode ? 'Voltar para imagem' : 'Câmera ao vivo'}
          </button>

          {/* Botão de Conta-gotas destacado */}
          {!isCameraMode && imageSrc && !isPsd && (
            <button
              type="button"
              id="toggle-eyedropper-btn"
              onClick={handleToggleEyedropper}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition border shadow-xs ${
                isEyedropperActive
                  ? 'bg-black hover:bg-black text-white border-zinc-700 ring-2 ring-zinc-700'
                  : 'bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700'
              }`}
              title="Selecionar a cor de uma parte específica da estampa com o Conta-gotas" aria-pressed={(isEyedropperActive)}
            >
              <Pipette className={`w-3.5 h-3.5 ${isEyedropperActive ? 'animate-bounce text-white' : 'text-zinc-900 dark:text-zinc-200'}`} />
              <span>Conta-gotas</span>
              {isEyedropperActive && (
                <span className="text-[10px] font-black uppercase bg-white text-zinc-900 px-1 py-0.5 rounded leading-none">
                  Ativo
                </span>
              )}
            </button>
          )}

          {/* Botão de Conta-gotas Nativo (se suportado pelo navegador) */}
          {!isCameraMode && imageSrc && !isPsd && hasNativeEyeDropper && (
            <button
              type="button"
              id="native-eyedropper-btn"
              onClick={handleNativeEyeDropper}
              className="p-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 transition"
              title="Usar conta-gotas de precisão da tela"
            >
              <Pipette className="w-3.5 h-3.5 text-zinc-500 hover:text-zinc-900" />
            </button>
          )}

          <span className="page-action-hint">
            ou cole imagem/PSD/PSB com Ctrl+V
          </span>
        </div>
      </header>
      {/* Main workspace layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left / Center: Image preview & interactive canvas */}
        <div className="lg:col-span-6 space-y-6">
          <LiveColorCamera
            active={isCameraMode}
            catalog={cameraCatalog}
            activePrinterName={LIVE_CAMERA_PROFILE_NAME}
            onAddColor={color => addSampledColor(color.r, color.g, color.b, undefined, 'camera')}
          />
          <div
            id="identifier-image-workspace"
            hidden={isCameraMode}
            style={isCameraMode ? { display: 'none' } : undefined}
            onDragOver={e => e.preventDefault()}
            onDrop={handleDrop}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 shadow-xs relative min-h-[420px] flex flex-col justify-between"
          >
              {imageSrc && (
                <div className="flex items-center justify-end gap-1.5">
                  {/* Zoom controls */}
                  <button
                    type="button"
                    onClick={() => setZoom(z => Math.max(0.4, z - 0.2))}
                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                    title="Diminuir Zoom"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-mono font-medium text-zinc-500 w-10 text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom(z => Math.min(3, z + 0.2))}
                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                    title="Aumentar Zoom"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                    title="Redefinir Zoom"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

            {imageSrc && isPsd && (
              <p className="mt-2 text-[11px] text-zinc-900 dark:text-zinc-200">
                Imagem composta dos canais do {photoshopFormat}. As cores spot{spotColors.length ? ` (${spotColors.length})` : ''} são aproximadas automaticamente às cartelas; revise antes de enviar à ficha.
              </p>
            )}

            {/* Canvas Area */}
            <div
              ref={canvasContainerRef}
              className="flex-1 my-3 rounded-xl bg-zinc-100 dark:bg-zinc-950/60 overflow-hidden flex items-center justify-center min-h-[340px] p-4 relative border border-zinc-200/60 dark:border-zinc-800/60 select-none"
            >
              {/* Guidance banner when Eyedropper is active */}
              {imageSrc && isEyedropperActive && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-black text-white px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-lg flex items-center gap-2 pointer-events-none animate-in fade-in slide-in-from-top-2">
                  <Pipette className="w-3.5 h-3.5 animate-bounce" />
                  <span>Clique em qualquer ponto da imagem para selecionar a cor</span>
                </div>
              )}

              {/* Floating Magnifier Loupe when cursor is over image */}
              {imageSrc && loupePos && hoverColor && (
                <div
                  className="pointer-events-none absolute z-30 flex flex-col items-center"
                  style={{
                    left: `${Math.min(Math.max(loupePos.containerX, 60), loupePos.containerWidth - 60)}px`,
                    top: `${Math.max(loupePos.containerY - 145, 12)}px`,
                    transform: 'translateX(-50%)',
                  }}
                >
                  <div
                    className="w-20 h-20 rounded-full border-4 shadow-2xl overflow-hidden bg-zinc-900 relative ring-2 ring-black/40"
                    style={{ borderColor: hoverColor }}
                  >
                    <canvas
                      ref={loupeCanvasRef}
                      width={88}
                      height={88}
                      className="w-full h-full object-cover"
                    />
                    {/* Reticle center point */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-2 h-2 rounded-full border border-white bg-black/60 shadow-xs" />
                    </div>
                  </div>
                  <div className="mt-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/95 text-white border border-zinc-700 shadow-xl text-center backdrop-blur-xs max-w-[220px]">
                    <div className="flex items-center justify-center gap-1.5">
                      <div
                        className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                        style={{ backgroundColor: hoverColor }}
                      />
                      <span className="font-mono font-bold text-xs">{hoverColor}</span>
                    </div>
                    {hoverMatch && (
                      <p className="text-[10px] text-zinc-900 font-semibold truncate leading-tight mt-0.5">
                        {hoverMatch.reference} · {hoverMatch.name}
                      </p>
                    )}
                    <p className="text-[9px] text-zinc-400 mt-0.5">Clique para capturar e atribuir à Tela</p>
                  </div>
                </div>
              )}

              {imageSrc ? (
                <div
                  className="transition-transform origin-center"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <canvas
                    ref={canvasRef}
                    onClick={isPsd ? undefined : handleCanvasClick}
                    onMouseMove={isPsd ? undefined : handleCanvasMouseMove}
                    onMouseLeave={handleCanvasMouseLeave}
                    className={`${isPsd ? 'cursor-default' : 'cursor-crosshair'} shadow-md rounded-lg max-w-full max-h-[480px] object-contain`}
                  />
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="text-center p-8 cursor-pointer hover:opacity-80 transition flex flex-col items-center space-y-2"
                >
                  <div className="w-16 h-16 rounded-2xl bg-zinc-100 dark:bg-black/60 flex items-center justify-center text-zinc-900 dark:text-zinc-200">
                    <ImageIcon className="w-8 h-8" />
                  </div>
                  <p className="font-bold text-sm text-zinc-800 dark:text-zinc-200">
                    Arraste a imagem, o PSD ou o PSB da estampa aqui
                  </p>
                  <p className="text-xs text-zinc-400 max-w-xs">
                    Suporta JPG, PNG, WEBP, PSD e PSB. Você também pode colar um arquivo ou imagem com Ctrl+V.
                  </p>
                </div>
              )}
            </div>

            {/* Bottom action bar */}
            {imageSrc && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center gap-3">
                  {isPsd ? (
                    <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                      {spotColors.length} canais spot no {photoshopFormat}
                    </span>
                  ) : (
                    <>
                      <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Quantidade de Cores:</span>
                      <input
                        type="range"
                        min="3"
                        max={MAX_IDENTIFIED_COLORS}
                        value={colorCount}
                        onChange={e => setColorCount(Number(e.target.value))}
                        className="w-28 accent-black cursor-pointer"
                      />
                      <span className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-200">{colorCount}</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {!isPsd && (
                    <button
                      type="button"
                      id="bottom-eyedropper-btn"
                      onClick={handleToggleEyedropper}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition border ${
                        isEyedropperActive
                          ? 'bg-zinc-50 dark:bg-black/40 text-zinc-900 dark:text-zinc-200 border-zinc-300 dark:border-zinc-400'
                          : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                      }`} aria-pressed={(isEyedropperActive)}
                    >
                      <Pipette className="w-3.5 h-3.5 text-zinc-900" />
                      <span>{isEyedropperActive ? 'Conta-gotas Ativo' : 'Conta-gotas'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    id="extract-dominant-colors-btn"
                    onClick={handleExtractColors}
                    disabled={isProcessing}
                    className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 rounded-xl text-xs font-semibold flex items-center gap-2 transition disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-zinc-900 dark:text-zinc-200" />
                    <span>{isProcessing ? 'Analisando cores...' : 'Identificar Cores'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {identifiedColors.length > 0 && (
            <div className="flex justify-end">
              <div className="flex flex-col items-start sm:items-end gap-1">
                {identifiedColors.length > MAX_IDENTIFIED_COLORS && (
                  <span className="text-[10px] text-zinc-900 dark:text-zinc-200">
                    A ficha aceita até 14 cores. Remova as excedentes antes de enviar.
                  </span>
                )}
                <button
                  type="button"
                  id="send-to-ficha-btn"
                  onClick={handleSendToFicha}
                  disabled={identifiedColors.length > MAX_IDENTIFIED_COLORS}
                  className="px-4 py-2.5 bg-black hover:bg-black text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-sm transition self-start sm:self-auto shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>Enviar para Ficha Técnica</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Two sequential color columns beside the image. */}
        <div className={`lg:col-span-6 grid grid-cols-1 gap-2 items-start ${identifiedColors.length > 1 ? 'xl:grid-cols-2' : ''}`}>
          {colorColumns.map((colors, columnIndex) => {
            if (columnIndex === 1 && colors.length === 0) return null;
            const offset = columnIndex === 0 ? 0 : columnBreak;

            return (
              <div
                key={columnIndex}
                className="min-w-0 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3 shadow-xs"
              >
                <div className="min-h-[65px] pb-2 border-b border-zinc-100 dark:border-zinc-800">
                  <h2 className="text-[11px] font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1 whitespace-nowrap">
                    <Layers className="w-3.5 h-3.5 text-zinc-900 shrink-0" />
                    <span>Cores Identificadas ({identifiedColors.length})</span>
                  </h2>
                  <p className="text-[10px] text-zinc-500 leading-snug">
                    {columnIndex === 0
                      ? 'Defina para qual tela (01, 02...) vai cada cor antes de enviar'
                      : 'Continuação das cores identificadas, na mesma sequência'}
                  </p>
                  {columnIndex === 0 && identifiedColors.length > 0 && (
                    <div className="mt-1 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={handleRenumberTelas}
                        className="text-[9px] text-zinc-900 dark:text-zinc-200 hover:underline font-bold whitespace-nowrap"
                        title="Renumerar as telas sequencialmente (01, 02, 03...)"
                      >
                        Renumerar 01..N
                      </button>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                      <button
                        type="button"
                        onClick={() => setIdentifiedColors([])}
                        className="text-[10px] text-zinc-400 hover:text-zinc-900 transition"
                      >
                        Limpar
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-2.5 space-y-1.5">
                  {identifiedColors.length === 0 ? (
                    <div className="text-center py-16 text-zinc-400 text-xs">
                      {isCameraMode
                        ? 'Aponte a câmera e toque em "Adicionar cor à lista" para guardar uma leitura.'
                        : imageSrc
                        ? 'Clique em "Identificar Cores" ou clique diretamente em qualquer ponto da imagem para extrair amostras com o conta-gotas.'
                        : 'Faça upload de uma estampa para começar a identificação.'}
                    </div>
                  ) : (
                    colors.map((item, index) => renderColorItem(item, offset + index))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
