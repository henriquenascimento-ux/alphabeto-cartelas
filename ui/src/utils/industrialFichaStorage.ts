import { industrialImageSources, mapIndustrialImages, isStoredIndustrialImage, parseIndustrialProject, type IndustrialProject } from './industrialFicha';

export interface IndustrialLibraryEntry { id: string; reference: string; title: string; updatedAt: string; previewUrl?: string | null; }
export interface SavedIndustrialEntry extends IndustrialLibraryEntry { project: IndustrialProject; }
export class IndustrialStorageError extends Error {
  constructor(message: string, public status = 0) { super(message); this.name = 'IndustrialStorageError'; }
}

export async function readIndustrialResponse<T>(response: Response, fallback = 'Não foi possível salvar a ficha. Seus dados continuam na ficha aberta.'): Promise<T> {
  let body: Record<string, unknown> | null = null;
  try { const parsed: unknown = JSON.parse(await response.text()); if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>; } catch { /* A proxy can return plain text or HTML instead of JSON. */ }
  if (!response.ok || !body || body.ok !== true) {
    const message = response.status === 401 ? 'Sua sessão de edição expirou. Libere a edição e salve novamente.'
      : response.status === 413 ? 'O servidor recusou o tamanho do envio. Seus dados continuam na ficha aberta. Tente salvar novamente.'
      : typeof body?.message === 'string' ? body.message : fallback;
    throw new IndustrialStorageError(message, response.status);
  }
  return body as T;
}

const ENDPOINT = '/api/industrial-fichas';
const CHUNK_BYTES = 256 * 1024;
type Fetcher = typeof fetch;

async function uploadImage(id: string, image: Blob, fetcher: Fetcher): Promise<string> {
  if (!image.size || image.size > 10 * 1024 * 1024) throw new IndustrialStorageError('Uma imagem excede 10 MB. Importe uma versão menor para salvar no site.');
  const uploadId = Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
  const send = async (action: string, fields: Record<string, string | Blob> = {}) => {
    const body = new FormData(); body.set('action', action); body.set('id', id); body.set('uploadId', uploadId);
    for (const [key, value] of Object.entries(fields)) body.set(key, value);
    // Part and completion requests are idempotent, including a lost completion response.
    for (let attempt = 0; ; attempt++) {
      try { return await readIndustrialResponse<{ ok: true; url?: string }>(await fetcher(`${ENDPOINT}/assets`, { method: 'POST', body })); }
      catch (error) {
        if (attempt || (error instanceof IndustrialStorageError && error.status < 500 && error.status !== 0)) throw error instanceof IndustrialStorageError ? error : new IndustrialStorageError('A conexão foi interrompida. Seus dados continuam na ficha aberta. Tente salvar novamente.');
      }
    }
  };
  try {
    const parts = Math.ceil(image.size / CHUNK_BYTES);
    await send('init', { totalBytes: String(image.size), parts: String(parts) });
    for (let index = 0; index < parts; index++) await send('part', { index: String(index), image: image.slice(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES) });
    const result = await send('complete');
    if (!result.url || !isStoredIndustrialImage(result.url)) throw new IndustrialStorageError('O servidor não confirmou a imagem. Tente salvar novamente.');
    return result.url;
  } finally {
    const body = new FormData(); body.set('action', 'cancel'); body.set('id', id); body.set('uploadId', uploadId);
    await fetcher(`${ENDPOINT}/assets`, { method: 'POST', body }).catch(() => {});
  }
}

export async function saveIndustrialProject(
  input: { id: string; project: IndustrialProject; expectedUpdatedAt: string | null; cache?: Map<string, string>; onProgress?: (current: number, total: number) => void },
  fetcher: Fetcher = fetch,
): Promise<SavedIndustrialEntry> {
  const snapshot = structuredClone(input.project); const cache = input.cache || new Map<string, string>();
  const sources = new Set(industrialImageSources(snapshot).filter(src => !isStoredIndustrialImage(src)));
  let current = 0;
  for (const src of sources) {
    input.onProgress?.(++current, sources.size);
    if (cache.has(src)) continue;
    const response = await fetcher(src); if (!response.ok) throw new IndustrialStorageError('Não foi possível ler uma imagem da ficha. Importe-a novamente.');
    cache.set(src, await uploadImage(input.id, await response.blob(), fetcher));
  }
  // Only text and immutable image URLs enter the shared record.
  const project = parseIndustrialProject(mapIndustrialImages(snapshot, src => cache.get(src) || src));
  const confirmedEntry = (result: { entry: SavedIndustrialEntry }) => {
    if (result.entry?.id !== input.id || !Number.isFinite(Date.parse(result.entry.updatedAt))) throw new IndustrialStorageError('Não foi possível confirmar o salvamento. Seus dados continuam na ficha aberta.');
    return { ...result.entry, project: parseIndustrialProject(result.entry.project) };
  };
  const verifySaved = async () => {
    const saved = confirmedEntry(await readIndustrialResponse<{ entry: SavedIndustrialEntry }>(await fetcher(`${ENDPOINT}?id=${encodeURIComponent(input.id)}`, { cache: 'no-store' }), 'Não foi possível confirmar a ficha salva. Mantenha esta ficha aberta e tente novamente.'));
    if (JSON.stringify(saved.project) !== JSON.stringify(project)) throw new IndustrialStorageError('A ficha salva possui outra versão. Mantenha suas alterações abertas e reabra a versão da Biblioteca antes de atualizar.', 409);
    const library = await readIndustrialResponse<{ entries: IndustrialLibraryEntry[] }>(await fetcher(ENDPOINT, { cache: 'no-store' }), 'Não foi possível confirmar a ficha na Biblioteca. Mantenha esta ficha aberta e tente novamente.');
    if (!Array.isArray(library.entries) || !library.entries.some(entry => entry.id === saved.id && entry.updatedAt === saved.updatedAt)) throw new IndustrialStorageError('O salvamento ainda não foi confirmado na Biblioteca. Mantenha esta ficha aberta e tente salvar novamente.', 503);
    return saved;
  };
  try {
    confirmedEntry(await readIndustrialResponse<{ entry: SavedIndustrialEntry }>(await fetcher(ENDPOINT, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: input.id, project, expectedUpdatedAt: input.expectedUpdatedAt }),
    })));
    return await verifySaved();
  } catch (error) {
    // A connection can fail after the database commits. Confirm only an exact match;
    // never overwrite or accept somebody else's different revision as this save.
    if (!(error instanceof IndustrialStorageError) || error.status === 0 || error.status >= 500 || error.status === 409) {
      try {
        return await verifySaved();
      } catch { /* Keep the original error and editable draft if verification fails. */ }
    }
    throw error instanceof IndustrialStorageError ? error : new IndustrialStorageError('Não foi possível confirmar o salvamento. Seus dados continuam na ficha aberta. Tente salvar novamente.');
  }
}
