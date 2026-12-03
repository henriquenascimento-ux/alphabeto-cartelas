import { parseFluxoFicha, type FluxoFicha } from './fluxoFicha';

export interface FluxoDraft { project: FluxoFicha; id: string; updatedAt: string | null; dirty: boolean; }
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Este navegador não permite salvar o rascunho local. Baixe a ficha editável.')); return; }
    const request = indexedDB.open('alphabeto-fluxo-ficha-v1', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('draft'); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Não foi possível salvar o rascunho neste navegador. Baixe a ficha editável.'));
    request.onblocked = () => reject(new Error('Feche outra aba antiga do site para salvar o rascunho.'));
  });
}
export async function readFluxoDraft(): Promise<FluxoDraft | null> {
  const db = await database();
  const value = await new Promise<unknown>((resolve, reject) => {
    const transaction = db.transaction('draft', 'readonly'); const request = transaction.objectStore('draft').get('active');
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close(); transaction.onabort = () => { db.close(); reject(transaction.error); };
  });
  if (value == null) return null;
  const data = value as Partial<FluxoDraft>;
  if (typeof data.id !== 'string' || !/^fluxo-[a-z0-9-]{4,64}$/i.test(data.id) || typeof data.dirty !== 'boolean' || (data.updatedAt !== null && (typeof data.updatedAt !== 'string' || !Number.isFinite(Date.parse(data.updatedAt))))) throw new Error('O rascunho anterior está inválido. Abra seu arquivo editável ou uma ficha salva.');
  return { id: data.id, project: parseFluxoFicha(data.project), dirty: data.dirty, updatedAt: data.updatedAt };
}
export async function writeFluxoDraft(draft: FluxoDraft): Promise<void> {
  const valid = { ...draft, project: parseFluxoFicha(draft.project) };
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('draft', 'readwrite'); transaction.objectStore('draft').put(valid, 'active');
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(new Error('O rascunho não pôde ser salvo neste navegador. Baixe a ficha editável.')); };
    transaction.onabort = () => { db.close(); reject(new Error('O rascunho não pôde ser salvo neste navegador. Baixe a ficha editável.')); };
  });
}
