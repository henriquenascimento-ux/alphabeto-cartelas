import React, { useEffect, useRef, useState } from 'react';
import { Download, Maximize2, Monitor, X } from 'lucide-react';
import type { ExtensionPreview as Preview } from '../utils/extensionPreviews';

interface Props {
  title: string;
  previews: Preview[];
  downloadUrl: string;
  filename: string;
}

export const ExtensionPreview: React.FC<Props> = ({ title, previews, downloadUrl, filename }) => {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [viewport, setViewport] = useState({ width: 440, height: 420 });
  const frameRef = useRef<HTMLIFrameElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const preview = previews[active] ?? previews[0];

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const measure = () => setViewport({ width: Math.max(1, element.clientWidth), height: Math.max(1, element.clientHeight) });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const overflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    expandRef.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setExpanded(false); }
      if (event.key === 'Tab') {
        const controls = panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], iframe');
        if (!controls?.length) return;
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    const message = (event: MessageEvent) => {
      if (event.source === frameRef.current?.contentWindow && event.data?.type === 'alphabeto-preview-close') setExpanded(false);
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('message', message);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('message', message);
      previousFocus?.focus();
    };
  }, [expanded]);

  // Keep the original interface visible at half scale inside the smaller cards.
  const width = expanded ? viewport.width : Math.max(preview.width, viewport.width * 2);
  const scale = Math.min(1, viewport.width / width);

  return (
    <div className={expanded ? 'fixed inset-0 z-[10000] bg-zinc-950/80 p-3 sm:p-5 flex items-center justify-center' : ''}
      onClick={event => { if (expanded && event.target === event.currentTarget) setExpanded(false); }}>
      <div ref={panelRef} role={expanded ? 'dialog' : 'region'} aria-modal={expanded || undefined}
        aria-label={`${expanded ? 'Explorar' : 'Prévia de'} ${title}`}
        style={expanded ? { height: 'min(900px, calc(100dvh - 2rem))' } : undefined}
        className={`flex flex-col bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl overflow-hidden ${expanded ? 'w-full max-w-6xl shadow-2xl' : ''}`}>
        <div className="flex items-center justify-between gap-3 px-3 py-2.5 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-zinc-500 dark:text-zinc-400">
            <Monitor className="w-4 h-4 shrink-0" />
            <span className="text-xs font-bold truncate">{expanded ? title : 'Prévia interativa'}</span>
          </div>
          <button ref={expandRef} type="button" onClick={() => setExpanded(value => !value)}
            aria-label={expanded ? `Fechar prévia de ${title}` : `Ampliar prévia de ${title}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:text-orange-600 px-2 py-1 rounded-md focus-visible:outline-orange-500 shrink-0">
            {expanded ? <X className="w-4 h-4" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {expanded ? 'Fechar' : 'Ampliar'}
          </button>
        </div>
        {previews.length > 1 && <div className="flex gap-1 p-2 bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 shrink-0" role="group" aria-label="Interfaces incluídas no download">
          {previews.map((item, index) => <button type="button" key={item.url} aria-pressed={active === index} onClick={() => setActive(index)}
            className={`flex-1 rounded-lg px-2 py-2 text-xs font-bold ${active === index ? 'bg-white dark:bg-zinc-700 text-orange-600 dark:text-orange-400 shadow-xs' : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800'}`}>
            {item.label}
          </button>)}
        </div>}
        <div ref={viewportRef} className={`relative overflow-hidden bg-white ${expanded ? 'flex-1 min-h-0' : 'h-[210px]'}`}>
          <iframe ref={frameRef} src={preview.url} title={`${title} — ${preview.label}`} loading="lazy"
            sandbox="allow-scripts allow-downloads allow-modals" referrerPolicy="no-referrer"
            style={{ position: 'absolute', left: 0, top: 0, width, height: Math.ceil(viewport.height / scale), transform: `scale(${scale})`, transformOrigin: 'top left', border: 0 }} />
        </div>
        <div className="flex items-center justify-between gap-3 px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Clique e explore. Alterações na prévia são temporárias.</p>
          {expanded && <a href={downloadUrl} download={filename} className="inline-flex items-center gap-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold px-3 py-2 shrink-0"><Download className="w-4 h-4" /> Baixar extensão</a>}
        </div>
      </div>
    </div>
  );
};
