import React, { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { createSwatchImage, createSwatchPdf, type SwatchImageData } from '../utils/swatchImage';
import { downloadBlob, sanitizeFilename } from '../utils/exportUtils';
import { shareSwatchFile, whatsappSwatchLink } from '../utils/swatchShare';

function WhatsAppIcon() {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#128C7E] dark:text-[#25D366]">
    <path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.4-4.7a8.5 8.5 0 1 1 16.1-4.2Z"/>
    <path d="m8.6 7.3 1.4 2.5-1.1 1.1a9.2 9.2 0 0 0 4.1 4l1-1.1 2.6 1.3c-.3 1.2-1.2 1.9-2.4 1.7-3.4-.5-6.4-3.5-6.9-6.8-.2-1.2.3-2.2 1.3-2.7Z"/>
  </svg>;
}

export function SwatchDownloadDialog({ sample, onClose, onShowToast }: {
  sample: SwatchImageData & { cardElement: HTMLElement }; onClose: () => void; onShowToast: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [pngFile, setPngFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(true);
  const [prepareAttempt, setPrepareAttempt] = useState(0);
  const [manualShare, setManualShare] = useState(false);
  const basename = `${sanitizeFilename(sample.paletteTitle)}_${sanitizeFilename(sample.name)}_${sanitizeFilename(sample.reference)}`;
  const shareText = `${sample.name} · ${sample.reference} · ${sample.hex.toUpperCase()}\n${sample.paletteTitle} · ${sample.profile}`;
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let active = true;
    setPreparing(true); setPngFile(null); setManualShare(false);
    void createSwatchImage(sample.cardElement).then(blob => {
      if (active) setPngFile(new File([blob], `${basename}.png`, { type: 'image/png' }));
    }).catch(() => {
      // Keep downloads available and offer an explicit retry for sharing.
    }).finally(() => { if (active) setPreparing(false); });
    return () => { active = false; };
  }, [sample, basename, prepareAttempt]);
  async function share() {
    if (busy || !pngFile) return;
    setBusy(true); setManualShare(false);
    try {
      const result = await shareSwatchFile(pngFile, shareText);
      if (result === 'manual') {
        downloadBlob(pngFile, pngFile.name);
        setManualShare(true);
      }
    } catch {
      onShowToast('Não foi possível preparar o compartilhamento. Tente baixar o PNG.');
    } finally { setBusy(false); }
  }
  async function save(format: 'png' | 'pdf') {
    if (busy) return;
    setBusy(true);
    try {
      const blob = format === 'pdf' ? await createSwatchPdf(sample, sample.cardElement) : pngFile ?? await createSwatchImage(sample.cardElement);
      downloadBlob(blob, `${basename}.${format}`);
      onShowToast(`Download de ${sample.name} em ${format.toUpperCase()} iniciado.`);
      dialog.current?.close();
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'Não foi possível baixar a amostra.');
    } finally { setBusy(false); }
  }
  return <dialog ref={dialog} onClose={onClose} onClick={event => { if (event.target === event.currentTarget && !busy) dialog.current?.close(); }}
    aria-labelledby="swatch-download-title" aria-busy={busy}
    className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-sm overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-black/50 dark:border-zinc-700 dark:bg-[#181818] dark:text-white">
    <div className="flex items-center justify-between gap-3">
      <h2 id="swatch-download-title" className="text-lg font-bold">Baixar amostra</h2>
      <button type="button" disabled={busy} onClick={() => dialog.current?.close()} aria-label="Fechar download da amostra" className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-2"><X size={20}/></button>
    </div>
    <div className="mt-4 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700">
      <div className="h-28" style={{backgroundColor: sample.hex}}/>
      <div className="space-y-1 p-3"><p className="break-words text-base font-bold">{sample.name}</p><p className="text-sm">{sample.reference} · {sample.hex.toUpperCase()}</p><p className="text-sm text-zinc-500 dark:text-zinc-400">{sample.profile} · {sample.paletteTitle}</p></div>
    </div>
    <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">Cartão em 800 × 918 px, com nome, referência e códigos de cor. Mesmo padrão ao compartilhar no WhatsApp.</p>
    <div className="mt-4 grid grid-cols-2 gap-3">
      {(['png', 'pdf'] as const).map(format => <button key={format} type="button" disabled={busy} onClick={() => void save(format)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 text-base font-semibold hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-600 dark:hover:bg-zinc-800 focus-visible:outline-2"><Download size={18}/>{format.toUpperCase()}</button>)}
    </div>
    <button type="button" disabled={busy || preparing || !pngFile} onClick={() => void share()} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 text-base font-semibold hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-600 dark:hover:bg-zinc-800 focus-visible:outline-2">
      <WhatsAppIcon/>{preparing ? 'Preparando PNG…' : 'Compartilhar no WhatsApp'}
    </button>
    {!preparing && !pngFile && <button type="button" onClick={() => setPrepareAttempt(value => value + 1)} className="mt-2 w-full rounded-lg p-2 text-sm underline focus-visible:outline-2">Tentar preparar o PNG novamente</button>}
    {manualShare && <div role="status" className="mt-3 rounded-xl bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
      <p>O PNG foi baixado. Abra o WhatsApp e anexe o arquivo à conversa.</p>
      <a href={whatsappSwatchLink(shareText)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold underline focus-visible:outline-2"><WhatsAppIcon/>Abrir WhatsApp</a>
    </div>}
  </dialog>;
}
