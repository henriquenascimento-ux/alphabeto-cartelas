'use client';

import React, { useEffect, useState } from 'react';
import { FileText, FolderOpen, Search } from 'lucide-react';
import { isStoredIndustrialImage } from '../utils/industrialFicha';
import { readIndustrialResponse, type IndustrialLibraryEntry } from '../utils/industrialFichaStorage';

const searchable = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

export function IndustrialFichaLibrary({ onOpen, refreshKey = 0 }: { onOpen: (id: string) => void; refreshKey?: number }) {
  const [entries, setEntries] = useState<IndustrialLibraryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    void (async () => {
      try {
        const result = await readIndustrialResponse<{ entries: IndustrialLibraryEntry[] }>(await fetch('/api/industrial-fichas', { cache: 'no-store', signal: controller.signal }), 'Não foi possível carregar as fichas industriais.');
        if (!Array.isArray(result.entries)) throw new Error('Não foi possível carregar as fichas industriais.');
        if (!controller.signal.aborted) setEntries(result.entries);
      } catch (reason) { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar as fichas industriais.'); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [revision, refreshKey]);
  const query = searchable(search.trim());
  const filtered = entries.filter(entry => searchable(`${entry.reference} ${entry.title}`).includes(query));
  return <section aria-label="Fichas industriais na Biblioteca" className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-base font-bold"><FileText className="h-5 w-5" /> Fichas industriais {!loading && !error && <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">{entries.length}</span>}</h2><p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Fichas salvas no site, com imagens, tamanhos e rapport. Abra uma ficha para continuar a edição.</p></div>
      <label className="flex w-full items-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 dark:border-zinc-600 sm:max-w-xs"><Search className="h-4 w-4 shrink-0" /><input value={search} onChange={event => setSearch(event.target.value)} aria-label="Buscar fichas industriais na biblioteca" placeholder="Buscar referência ou descrição..." className="min-w-0 flex-1 bg-transparent text-sm outline-none" /></label>
    </div>
    <button type="button" onClick={() => setRevision(value => value + 1)} disabled={loading} className="mt-3 rounded-lg border border-zinc-300 px-3 py-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 dark:border-zinc-600">Atualizar fichas industriais</button>
    {loading && <p role="status" className="mt-4 text-sm text-zinc-500">Carregando fichas industriais...</p>}
    {error && <div role="alert" className="mt-4 text-sm"><p>{error}</p><button type="button" onClick={() => setRevision(value => value + 1)} className="mt-2 rounded-lg border px-3 py-2 font-bold focus-visible:outline-2 focus-visible:outline-offset-2">Tentar novamente</button></div>}
    {!loading && !error && !filtered.length && <p className="mt-4 text-sm text-zinc-500">{entries.length ? 'Nenhuma ficha industrial encontrada.' : 'Nenhuma ficha industrial salva. Use “Salvar na Biblioteca” no editor de Fichas industriais para adicioná-la aqui.'}</p>}
    {!loading && !error && Boolean(filtered.length) && <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(entry => <button key={entry.id} type="button" aria-label={`Abrir ficha industrial ${entry.reference || entry.title || 'sem referência'}`} onClick={() => onOpen(entry.id)} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-200 text-left transition-colors hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-zinc-700 dark:hover:border-zinc-400">
      <div className="flex h-36 items-center justify-center bg-zinc-50 p-2 dark:bg-zinc-800">{entry.previewUrl && isStoredIndustrialImage(entry.previewUrl) ? <img src={entry.previewUrl} alt={`Prévia da ficha ${entry.reference || 'industrial'}`} loading="lazy" className="h-full w-full object-contain" /> : <FileText aria-hidden="true" className="h-10 w-10 text-zinc-400" />}</div>
      <div className="flex w-full flex-1 flex-col gap-1 p-3"><strong className="break-words text-sm">{entry.reference || 'Sem referência'}</strong><span className="break-words text-sm">{entry.title || 'Sem descrição'}</span><span className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{Number.isFinite(Date.parse(entry.updatedAt)) ? `Atualizada em ${new Date(entry.updatedAt).toLocaleDateString('pt-BR')}` : 'Salva no site'}</span><span className="mt-2 flex items-center gap-2 text-xs font-bold"><FolderOpen className="h-4 w-4" /> Abrir ficha industrial</span></div>
    </button>)}</div>}
  </section>;
}
