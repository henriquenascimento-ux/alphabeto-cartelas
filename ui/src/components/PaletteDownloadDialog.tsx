import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Palette } from '../types';
import { downloadBlob, sanitizeFilename } from '../utils/exportUtils';
import { createPaletteCollectionPdf, createPalettePdf } from '../utils/palettePdf';

const FORMATS = ['pdf', 'png', 'jpg'] as const;
type Format = typeof FORMATS[number];

type Props = {
  profileId: string;
  profileName: string;
  overrides: Record<string, string>;
  onClose: () => void;
  onShowToast: (message: string) => void;
} & ({ palette: Palette; catalog: readonly Palette[]; collection?: never } | { collection: readonly Palette[]; palette?: never; catalog?: never });

function collectionPagePaths(collection: readonly Palette[]) {
  return collection.map((palette, index) => {
    const folder = `${String(index + 1).padStart(2, '0')}_${sanitizeFilename(palette.title)}`;
    return `${folder}/pagina-01`;
  });
}

export function PaletteDownloadDialog({ palette, catalog, collection, profileId, profileName, overrides, onClose, onShowToast }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState<Format | null>(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const heading = collection ? 'Baixar todas as cartelas' : 'Baixar cartela completa';

  useEffect(() => { dialog.current?.showModal(); }, []);

  async function download(format: Format) {
    if (busy) return;
    setBusy(format);
    setError('');
    setProgress('');
    try {
      const basename = palette
        ? `${palette.title.replace(/[\\/:*?"<>|\s]+/g, '_')}_AlphaCartelas`
        : 'Todas_as_cartelas_AlphaCartelas';
      const pdf = palette
        ? await createPalettePdf(palette, profileId, profileName, overrides, catalog)
        : await createPaletteCollectionPdf(collection, profileId, profileName, overrides);
      if (format === 'pdf') {
        downloadBlob(pdf, `${basename}.pdf`);
      } else {
        const { renderPaletteImages } = await import('../utils/paletteImage');
        const { blob, filename } = await renderPaletteImages(pdf, format, basename, {
          pagePaths: collection && collectionPagePaths(collection),
          onPage: (page, total) => setProgress(`Preparando cartela ${page} de ${total}…`),
        });
        downloadBlob(blob, filename);
      }
      onShowToast(`Download ${palette ? `da ${palette.title}` : 'de todas as cartelas'} em ${format.toUpperCase()} iniciado.`);
      dialog.current?.close();
    } catch {
      setError(`Não foi possível gerar a cartela em ${format.toUpperCase()}. Tente novamente.`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="palette-download-title"
      onClose={onClose}
      onCancel={event => { if (busy) event.preventDefault(); }}
      onClick={event => { if (event.target === event.currentTarget && !busy) dialog.current?.close(); }}
      className="m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-black/50 dark:border-zinc-700 dark:bg-[#181818] dark:text-white"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="palette-download-title" className="text-lg font-bold">{heading}</h2>
        <button type="button" disabled={Boolean(busy)} onClick={() => dialog.current?.close()} aria-label="Fechar download da cartela" className="rounded-lg p-2">
          <X size={20} />
        </button>
      </div>
      <p className="mt-2 break-words text-sm font-semibold">{collection ? `${collection.length} cartelas · ${profileName}` : palette.title}</p>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">Uma folha A4 paisagem por cartela, com fundo branco. PNG e JPG em 300 dpi.</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {FORMATS.map(format => (
          <button key={format} type="button" disabled={Boolean(busy)} onClick={() => void download(format)} className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-zinc-300 px-2 py-2 text-sm font-semibold disabled:opacity-50 dark:border-zinc-600">
            <Download size={16} aria-hidden="true" />
            {format.toUpperCase()}
          </button>
        ))}
      </div>
      {collection && <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-300">PDF único com todas as cartelas. PNG e JPG em ZIP, com uma imagem por cartela.</p>}
      {busy && <p role="status" className="mt-3 text-sm">{progress || `Gerando ${busy.toUpperCase()}…`}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
    </dialog>
  );
}
