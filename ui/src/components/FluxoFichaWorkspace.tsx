import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, Maximize2, Minimize2, ZoomIn, ZoomOut } from 'lucide-react';
import { type FluxoFicha } from '../utils/fluxoFicha';
import { FLUXO_PREVIEW_WIDTH, fluxoPreviewFit } from '../utils/fluxoFichaPreview';
import { FluxoFichaSheet, type FluxoSheetTab } from './FluxoFichaSheet';
import { useFichaCarousel } from './useFichaCarousel';

export interface FluxoAdjacentPreview { id: string; reference: string; project: FluxoFicha; index: number; tab: FluxoSheetTab; photoPage: number; label: string; }
interface Props {
  activeId?: string; project: FluxoFicha; tab: FluxoSheetTab; photoPage: number; busy: boolean;
  index: number; count: number; previous: FluxoAdjacentPreview; next: FluxoAdjacentPreview;
  onPrevious: () => void; onNext: () => void;
  actions: React.ReactNode; exports: React.ReactNode; children: React.ReactNode;
}
const noChange = () => {};

function Preview({ project, tab, photoPage }: Pick<Props, 'project' | 'tab' | 'photoPage'>) {
  return <FluxoFichaSheet project={project} tab={tab} photoPage={photoPage} readOnly busy={false}
    onChange={noChange} onRequestImage={noChange} onRemoveImage={noChange} />;
}

export function FluxoFichaWorkspace({ activeId, project, tab, photoPage, busy, index, count, previous, next, onPrevious, onNext, actions, exports, children }: Props) {
  const [scaleMode, setScaleMode] = useState<'fit' | '100' | 'custom'>('fit');
  const [zoomScale, setZoomScale] = useState(0.62);
  const [fullscreen, setFullscreen] = useState(false);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const carousel = useFichaCarousel(activeId || String(index), index, count);
  const { sheetHeight, previewHeight } = carousel;
  const goPrevious = () => carousel.navigate(-1, onPrevious, previous.id);
  const goNext = () => carousel.navigate(1, onNext, next.id);
  const fitScale = fluxoPreviewFit(viewport.width, viewport.height, previewHeight, count);
  const scale = scaleMode === 'fit' ? fitScale : scaleMode === '100' ? 1 : zoomScale;

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setViewport(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure); observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!fullscreen) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setFullscreen(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [fullscreen]);

  const adjustZoom = (delta: number) => { setScaleMode('custom'); setZoomScale(Math.max(0.25, Math.min(2, Number((scale + delta).toFixed(2))))); };
  const adjacent = (preview: FluxoAdjacentPreview, direction: 'previous' | 'next', navigate: () => void) => <button
    type="button" data-ficha-position={direction} className={`fluxo-adjacent fluxo-adjacent-${direction} ficha-orbit-slot ficha-orbit-${direction}`} disabled={busy || count < 2}
    onClick={navigate} aria-label={`${direction === 'previous' ? 'Página anterior' : 'Próxima página'}: ${preview.label}`}>
    <span className="fluxo-preview-badge">Página {String(preview.index + 1).padStart(2, '0')} · {preview.label}</span>
    <div className="fluxo-adjacent-paper ficha-orbit-paper" aria-hidden="true">
      <Preview project={preview.project} tab={preview.tab} photoPage={preview.photoPage} />
    </div>
  </button>;

  return <div className={`fluxo-editor-workspace ${fullscreen ? 'is-fullscreen' : ''}`}>
    <div className="fluxo-editor-topbar">
      <div className="fluxo-editor-actions">
        <span className="fluxo-ficha-indicator" title={project.fields.reference || 'Nova referência'}><Layers />Página {String(index + 1).padStart(2, '0')} de {String(count).padStart(2, '0')}</span>
        {actions}
      </div>
      <div className="fluxo-view-controls">
        <button type="button" aria-pressed={scaleMode === 'fit'} onClick={() => setScaleMode('fit')} title="Ajustar a ficha central e as prévias completas, sem cortes">Ajustar (98%)</button>
        <button type="button" aria-pressed={scaleMode === '100'} onClick={() => setScaleMode('100')}>100% A4</button>
        <button type="button" className="fluxo-icon-button" aria-label="Diminuir zoom" onClick={() => adjustZoom(-0.05)}><ZoomOut /></button>
        <span className="fluxo-zoom-value">{Math.round(scale * 100)}%</span>
        <button type="button" className="fluxo-icon-button" aria-label="Aumentar zoom" onClick={() => adjustZoom(0.05)}><ZoomIn /></button>
        <button type="button" className="fluxo-icon-button" aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} aria-pressed={fullscreen} onClick={() => setFullscreen(previous => !previous)}>{fullscreen ? <Minimize2 /> : <Maximize2 />}</button>
        <div className="fluxo-editor-exports">{exports}</div>
      </div>
    </div>
    <div className="fluxo-editor-split">
      <aside className="fluxo-editor-sidebar" aria-label="Dados e ferramentas da ficha">{children}</aside>
      <div className="fluxo-preview-stage" aria-label="Visualização da ficha">
        <button type="button" className="fluxo-stage-arrow is-previous" aria-label="Página anterior" title={`Página anterior: ${previous.label}`} disabled={busy || count < 2} onClick={goPrevious}><ChevronLeft /></button>
        <button type="button" className="fluxo-stage-arrow is-next" aria-label="Próxima página" title={`Próxima página: ${next.label}`} disabled={busy || count < 2} onClick={goNext}><ChevronRight /></button>
        <div ref={viewportRef} className={`fluxo-stage-viewport ${scaleMode === 'fit' ? 'is-fit' : 'is-scrollable'}`}>
          <div className="fluxo-scaled-box ficha-carousel-box" style={{ width: carousel.width * scale, height: previewHeight * scale }}>
            <div ref={carousel.anchorRef} className="fluxo-preview-anchor ficha-orbit" style={{ width: FLUXO_PREVIEW_WIDTH, height: sheetHeight, zoom: scale, ...carousel.style }}>
              {count > 1 && adjacent(previous, 'previous', goPrevious)}
              <div data-ficha-position="current" className="fluxo-featured ficha-orbit-slot ficha-orbit-current">
                <div className="fluxo-featured-paper ficha-orbit-paper"><Preview project={project} tab={tab} photoPage={photoPage} /></div>
              </div>
              {count > 1 && adjacent(next, 'next', goNext)}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>;
}
