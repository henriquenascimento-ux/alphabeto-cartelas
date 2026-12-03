import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, FolderOpen, Loader2, RefreshCw } from 'lucide-react';
import { COMPANY_FICHA_FOLDER_PATH } from '../utils/fichaFolder';
import type { FichaCopyResult } from '../utils/fichaSave';

export interface FichaCopyNotice {
  referenceId: string;
  code: string;
  copy: FichaCopyResult;
}

interface Props {
  ready: boolean;
  supported: boolean;
  reason: string | null;
  directoryName: string | null;
  warning: string | null;
  error: string | null;
  busy: boolean;
  notices: FichaCopyNotice[];
  onConnect: () => void;
  onForget: () => void;
  onRetry: (referenceId: string) => void;
}

/** The displayed company path is guidance; only the browser-selected handle grants access. */
export function FichaFolderPanel({
  ready, supported, reason, directoryName, warning, error, busy, notices, onConnect, onForget, onRetry,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const pending = notices.filter(notice => notice.copy.status === 'pending');
  const latestSaved = notices.find(notice => notice.copy.status === 'saved');
  const disabled = !ready || !supported || busy;

  return (
    <section aria-label="Salvar na pasta da empresa" className="shrink-0 mb-3 bg-transparent px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <button type="button" aria-expanded={expanded} aria-controls="ficha-folder-details" onClick={() => setExpanded(value => !value)} className="ficha-folder-toggle flex min-w-0 items-center gap-2 text-left text-zinc-700 dark:text-zinc-200">
          <FolderOpen className="h-4 w-4 shrink-0 text-zinc-900" aria-hidden="true" />
          <span className="font-bold">Pasta da empresa</span>
          <span className="max-w-64 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
            {!ready ? 'Carregando…' : directoryName || 'Selecione a pasta neste computador'}
          </span>
          <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
        <button id="connect-ficha-folder-btn" type="button" onClick={onConnect} disabled={disabled} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 font-bold text-zinc-700 transition hover:border-zinc-700 hover:text-zinc-900 disabled:cursor-wait disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200">
          {busy && <Loader2 aria-hidden="true" className="h-3 w-3 animate-spin" />}
          {directoryName ? 'Trocar / reconectar pasta' : 'Selecionar pasta'}
        </button>
      </div>

      {!directoryName && ready && supported && <p className="mt-1.5 break-all text-[11px] text-zinc-500 dark:text-zinc-400">{COMPANY_FICHA_FOLDER_PATH}</p>}
      {!supported && ready && <p className="mt-2 text-[11px] text-zinc-900 dark:text-zinc-200">{reason} A Biblioteca continua disponível; o botão .AI permite baixar a cópia manualmente.</p>}
      {(warning || error) && <p role="status" className="mt-2 break-words text-[11px] text-zinc-900 dark:text-zinc-200">{error || warning}</p>}

      {expanded && <div id="ficha-folder-details" className="mt-2 space-y-1.5 border-t border-zinc-100 pt-2 text-[11px] leading-relaxed text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        <p>Selecione no Windows: <span className="break-all font-medium text-zinc-700 dark:text-zinc-200">{COMPANY_FICHA_FOLDER_PATH}</span>.</p>
        <p>Ao salvar, a referência fica na Biblioteca e todas as suas fichas são reunidas em <strong>REFERÊNCIA.ai</strong>. Um novo salvamento atualiza esse arquivo na pasta selecionada.</p>
        <p>AI legado: cada ficha é agrupada em tamanho A4 no mesmo documento. Imagens permanecem incorporadas; não há garantia de abertura em todas as versões do Illustrator.</p>
        <p>A pasta é lembrada neste navegador. O Windows precisa ter acesso à unidade Q: e o navegador pode pedir a permissão novamente.</p>
        {directoryName && <button type="button" disabled={busy} onClick={onForget} className="font-medium underline decoration-zinc-300 underline-offset-2 hover:text-zinc-900 disabled:opacity-50">Desconectar pasta deste navegador</button>}
      </div>}

      <div aria-live="polite" aria-atomic="false">
        {busy && <p className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-500"><Loader2 aria-hidden="true" className="h-3 w-3 animate-spin" /> Preparando o salvamento e a cópia da referência…</p>}
        {!busy && pending.length === 0 && latestSaved?.copy.status === 'saved' && <p className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-900 dark:text-zinc-200"><CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" /> Biblioteca e pasta salvas · {latestSaved.copy.filename}</p>}
        {pending.length > 0 && <div className="mt-2 max-h-36 space-y-2 overflow-y-auto border-t border-zinc-100 pt-2 dark:border-zinc-800">
          {pending.map(notice => <div key={notice.referenceId} className="flex items-start justify-between gap-3">
            <p className="min-w-0 text-[11px] leading-relaxed text-zinc-900 dark:text-zinc-200">
              <strong>Ref. {notice.code}: Biblioteca salva; cópia na pasta pendente.</strong>
              {notice.copy.status === 'pending' && <span className="block break-words font-normal">{notice.copy.reason}</span>}
            </p>
            <button type="button" disabled={disabled} onClick={() => onRetry(notice.referenceId)} className="flex shrink-0 items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1.5 text-[11px] font-bold text-zinc-900 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-400 dark:text-zinc-200 dark:hover:bg-black">
              <RefreshCw aria-hidden="true" className="h-3 w-3" /> Gravar cópia
            </button>
          </div>)}
        </div>}
      </div>
    </section>
  );
}
