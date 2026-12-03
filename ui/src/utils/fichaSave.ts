import type { FichaState } from '../types';

export type FolderPreparation<Handle> =
  | { handle: Handle; reason?: undefined }
  | { handle?: undefined; reason: string };

export type FichaCopyResult =
  | { status: 'saved'; filename: string; reason?: undefined }
  | { status: 'pending'; filename?: string; reason: string };

export interface FichaSaveResult {
  entries: FichaState[];
  copy: FichaCopyResult;
}

export interface FichaSaveFeedback {
  message: string;
  type: 'success' | 'info';
}

interface CopyTools<Handle> {
  filenameFor: (reference: string) => string;
  exportAi: (entries: FichaState[]) => Promise<Blob>;
  writeFolder: (handle: Handle, filename: string, blob: Blob) => Promise<void>;
}

interface SaveTools<Handle> extends CopyTools<Handle> {
  prepareFolder: () => Promise<FolderPreparation<Handle>>;
  saveLibrary: () => Promise<FichaState[]>;
}

function reasonFor(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Copy only server-confirmed sheets. A failed export/write never undoes a library save. */
export async function copySavedReferenceToFolder<Handle>(
  entries: FichaState[],
  prepared: FolderPreparation<Handle>,
  tools: CopyTools<Handle>,
): Promise<FichaCopyResult> {
  let filename: string | undefined;
  try {
    if (!entries.length) throw new Error('Esta referência não está mais na Biblioteca.');
    filename = tools.filenameFor(entries[0].code);
    if (prepared.handle === undefined) return { status: 'pending', filename, reason: prepared.reason || 'Selecione a pasta para gravar a cópia.' };
    const blob = await tools.exportAi(entries);
    if (!blob || blob.size === 0) throw new Error('O arquivo Illustrator ficou vazio. Tente gerar a cópia novamente.');
    await tools.writeFolder(prepared.handle, filename, blob);
    return { status: 'saved', filename };
  } catch (error) {
    return { status: 'pending', filename, reason: reasonFor(error, 'Não foi possível gravar a cópia na pasta da empresa.') };
  }
}

/** The picker/permission request runs before network work, while the click is still active. */
export async function saveReferenceWithFolder<Handle>(tools: SaveTools<Handle>): Promise<FichaSaveResult> {
  let prepared: FolderPreparation<Handle>;
  try {
    prepared = await tools.prepareFolder();
  } catch (error) {
    prepared = { reason: reasonFor(error, 'Acesso à pasta não autorizado neste navegador.') };
  }
  // A rejected library request is intentionally allowed to propagate. Nothing is exported in that case.
  const entries = await tools.saveLibrary();
  const copy = await copySavedReferenceToFolder(entries, prepared, tools);
  return { entries, copy };
}
