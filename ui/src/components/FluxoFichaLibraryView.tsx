'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, FileStack, FolderKanban, Loader2, Plus, RefreshCw, Search } from 'lucide-react';
import { FLUXO_STAGES, type FluxoStage } from '../utils/fluxoFicha';

interface Entry {
  id: string;
  reference: string;
  title: string;
  collection: string;
  stage: FluxoStage;
  updatedAt: string;
}
interface Props {
  isActive: boolean;
  onOpenFicha: (id?: string, mode?: 'open' | 'duplicate' | 'new') => void;
}

const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
const controlClass = 'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-700 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:ring-orange-950';

export function FluxoFichaLibraryView({ isActive, onOpenFicha }: Props) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/fluxo-fichas', { cache: 'no-store', signal: controller.signal });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.entries)) throw new Error(typeof result.message === 'string' ? result.message : 'Não foi possível carregar a biblioteca.');
      if (!controller.signal.aborted && request.current === controller) setEntries(result.entries);
    } catch (err) {
      if (!controller.signal.aborted && request.current === controller) setError(err instanceof Error ? err.message : 'Não foi possível carregar a biblioteca. Tente novamente.');
    } finally {
      if (!controller.signal.aborted && request.current === controller) { setLoaded(true); setLoading(false); }
    }
  }, []);

  useEffect(() => {
    if (!isActive) return;
    void refresh();
    return () => { request.current?.abort(); request.current = null; };
  }, [isActive, refresh]);

  const search = normalizeSearch(query);
  const filtered = entries.filter(entry => (!stage || entry.stage === stage) && normalizeSearch(`${entry.reference} ${entry.title} ${entry.collection}`).includes(search));
  if (!isActive) return null;

  return <section className="mx-auto w-full max-w-[1440px] space-y-5" aria-labelledby="fluxo-library-title" aria-busy={loading}>
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-orange-50 p-3 text-orange-500 dark:bg-orange-950/40"><FolderKanban className="h-6 w-6" aria-hidden="true" /></div>
        <div><h1 id="fluxo-library-title" className="text-xl font-bold text-zinc-900 dark:text-zinc-100">Biblioteca do Fluxo Ficha</h1><p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Fichas completas organizadas por referência.</p></div>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Atualizar biblioteca" disabled={loading} onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"><RefreshCw className={`h-4 w-4 ${loading ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />Atualizar</button>
        <button type="button" onClick={() => onOpenFicha(undefined, 'new')} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-orange-600"><Plus className="h-4 w-4" aria-hidden="true" />Nova referência</button>
      </div>
    </header>

    <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row">
      <label className="relative flex-1"><span className="sr-only">Buscar referência, descrição ou coleção</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400" aria-hidden="true" /><input type="search" aria-label="Buscar referência, descrição ou coleção" placeholder="Buscar referência, descrição ou coleção…" value={query} onChange={event => setQuery(event.target.value)} className={`${controlClass} pl-9`} /></label>
      <label className="sm:w-48"><span className="sr-only">Filtrar por etapa</span><select aria-label="Filtrar por etapa" value={stage} onChange={event => setStage(event.target.value)} className={controlClass}><option value="">Todas as etapas</option>{FLUXO_STAGES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
    </div>

    {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><p>{error}</p></div>}
    {!loaded || loading && !entries.length ? <p role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-500"><Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />Carregando referências salvas…</p>
      : error && !entries.length ? null
      : !entries.length ? <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center dark:border-zinc-700 dark:bg-zinc-900"><FileStack className="mx-auto mb-4 h-9 w-9 text-orange-400" aria-hidden="true" /><h2 className="text-base font-semibold text-zinc-800 dark:text-zinc-100">Nenhuma referência salva</h2><p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">Crie uma referência no Fluxo Ficha e clique em Salvar. A ficha da peça, as fotos e os demais dados ficarão reunidos aqui.</p></div>
      : <>
        <p role="status" className="text-xs text-zinc-500 dark:text-zinc-400">{filtered.length} de {entries.length} {entries.length === 1 ? 'referência salva' : 'referências salvas'}</p>
        {!filtered.length ? <p className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">Nenhuma referência encontrada. Ajuste a busca ou o filtro por etapa.</p>
          : <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{filtered.map(entry => <li key={entry.id}>
            <button type="button" aria-label={`Abrir referência ${entry.reference}`} onClick={() => onOpenFicha(entry.id)} className="group flex h-full w-full flex-col rounded-2xl border border-zinc-200 bg-white p-5 text-left shadow-sm transition hover:border-orange-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-orange-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-orange-700">
              <div className="mb-4 flex w-full items-center justify-between gap-3"><FileStack className="h-5 w-5 text-orange-500" aria-hidden="true" /><span className="rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">{entry.stage}</span></div>
              <strong className="break-all font-mono text-base text-zinc-900 dark:text-zinc-100">{entry.reference}</strong>
              <span className="mt-2 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-300">{entry.title || 'Sem descrição'}</span>
              <span className="mt-2 text-xs text-zinc-400">{entry.collection || 'Sem coleção'}</span>
              {Number.isFinite(Date.parse(entry.updatedAt)) && <time dateTime={entry.updatedAt} className="mt-4 text-[11px] text-zinc-400">Atualizada em {new Date(entry.updatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })}</time>}
              <span className="mt-4 flex w-full items-center justify-between border-t border-zinc-100 pt-3 text-xs font-semibold text-orange-600 dark:border-zinc-800 dark:text-orange-400">Abrir ficha<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
            </button>
          </li>)}</ul>}
      </>}
  </section>;
}
