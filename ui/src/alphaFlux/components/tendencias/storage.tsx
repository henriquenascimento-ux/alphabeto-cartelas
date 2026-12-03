import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
export const TendenciasStorageContext = createContext({ isAdminUnlocked: false, onRequestAdminUnlock() {}, onShowToast(_message: string, _type?: 'success' | 'error' | 'info') {} });
async function readJson(path: string, options?: RequestInit) {
  const response = await fetch(path, { cache: 'no-store', ...options }); const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Não foi possível salvar.'); return data;
}
export function useTendenciasRecords<T>(kind: 'analises' | 'moodboards' | 'briefings', initial: T[] | (() => T[])) {
  const [records, setRecords] = useState<T[]>(initial); const [status, setStatus] = useState('Carregando biblioteca…');
  const snapshot = useRef({ records, stamp: null as string | null, ready: false }); const writing = useRef(false); const revision = useRef(0);
  const { isAdminUnlocked, onRequestAdminUnlock, onShowToast } = useContext(TendenciasStorageContext);
  const reload = useCallback(async (signal?: AbortSignal) => {
    if (writing.current) return;
    const requestRevision = ++revision.current;
    try {
      const data = await readJson(`/api/tendencias?kind=${kind}`, { signal }); if (signal?.aborted || requestRevision !== revision.current) return;
      const loaded = data.entries || snapshot.current.records;
      snapshot.current = { records: loaded, stamp: data.updatedAt, ready: true }; setRecords(loaded); setStatus('Biblioteca compartilhada no site');
    }
    catch (error) { if (!signal?.aborted && requestRevision === revision.current) { snapshot.current.ready = false; setStatus(error instanceof Error ? error.message : 'Biblioteca indisponível.'); } }
  }, [kind]);
  useEffect(() => { const controller = new AbortController(); void reload(controller.signal); return () => controller.abort(); }, [reload]);
  const save = async (update: T[] | ((previous: T[]) => T[])): Promise<boolean> => {
    if (!isAdminUnlocked) { onRequestAdminUnlock(); return false; }
    if (!snapshot.current.ready || writing.current) { onShowToast('Aguarde a biblioteca carregar ou concluir o salvamento.', 'info'); return false; }
    writing.current = true; ++revision.current; setStatus('Salvando no site…');
    const current = snapshot.current; const expectedUpdatedAt = current.stamp;
    try {
      const entries = structuredClone(typeof update === 'function' ? update(current.records) : update);
      for (const entry of entries as Array<T & { imagemUrl?: string }>) if (entry.imagemUrl?.startsWith('data:image/')) {
        const response = await fetch(entry.imagemUrl); const body = new FormData(); body.set('image', await response.blob(), 'estampa.png');
        const stored = await readJson('/api/tendencias/assets', { method: 'POST', body }); entry.imagemUrl = stored.url;
      }
      const data = await readJson('/api/tendencias', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, entries, expectedUpdatedAt }) });
      snapshot.current = { records: data.entries, stamp: data.updatedAt, ready: true }; setRecords(data.entries); setStatus('Salvo no site'); onShowToast('Conteúdo salvo no site.', 'success'); return true;
    } catch (error) { const message = error instanceof Error ? error.message : 'Não foi possível salvar.'; setStatus(message); onShowToast(message, 'error'); return false; }
    finally { writing.current = false; }
  };
  return { records, save, status, reload };
}
