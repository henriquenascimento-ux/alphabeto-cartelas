import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ensureFolderWriteAccess, forgetFichaFolderHandle, getFichaFolderSupport,
  persistFichaFolderHandle, readFichaFolderHandle, selectFichaFolder,
  type FichaDirectoryHandle, type FichaFolderSupport,
} from '../utils/fichaFolder';

export type FichaFolderStatus = 'loading' | 'unsupported' | 'disconnected' | 'connected' | 'connecting' | 'checking' | 'error';
export type FichaFolderPreparation = { handle: FichaDirectoryHandle; reason?: undefined } | { handle?: undefined; reason: string };

const WAIT_FOR_RESTORE = 'Aguarde a configuração da pasta e clique em Salvar novamente.';
const CANCELLED = 'Pasta não selecionada ou acesso não concedido. A cópia na pasta ficou pendente.';
const DENIED = 'Permissão de gravação não concedida. Permita o acesso à pasta para salvar a cópia.';
const SESSION_WARNING = 'Não foi possível lembrar a pasta. Ela continuará disponível nesta sessão; selecione-a novamente ao reabrir o site.';

function folderErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) {
    if (error.name === 'AbortError') return CANCELLED;
    if (error.name === 'NotAllowedError') return DENIED;
    if (error.name === 'SecurityError') return 'Clique novamente para permitir o acesso à pasta. Use o site aberto em uma guia do Chrome ou Edge.';
    if (error.name === 'NotFoundError') return 'A pasta não está disponível. Verifique a unidade de rede e selecione a pasta novamente.';
  }
  return error instanceof Error ? error.message : 'Não foi possível acessar a pasta. Selecione-a novamente.';
}

export function useFichaFolder() {
  const [ready, setReady] = useState(false);
  const [support, setSupport] = useState<FichaFolderSupport>({ supported: false, reason: null });
  const [directoryName, setDirectoryName] = useState<string | null>(null);
  const [status, setStatus] = useState<FichaFolderStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const handleRef = useRef<FichaDirectoryHandle | null>(null);
  const readyRef = useRef(false);
  const busyRef = useRef(false);
  const errorRef = useRef<string | null>(null);
  const revisionRef = useRef(0);

  const reportError = useCallback((message: string | null) => {
    errorRef.current = message;
    setError(message);
  }, []);

  useEffect(() => {
    let active = true;
    const initialRevision = revisionRef.current;
    const actualSupport = getFichaFolderSupport();
    const restoration = actualSupport.supported ? readFichaFolderHandle() : Promise.resolve(null);
    void restoration.then(restored => {
      if (active && revisionRef.current === initialRevision) {
        handleRef.current = restored;
        setDirectoryName(restored?.name ?? null);
      }
    }).catch(() => {
      if (active) setWarning('Não foi possível recuperar a pasta lembrada. Selecione-a para usar nesta sessão.');
    }).finally(() => {
      if (active) {
        readyRef.current = true;
        setReady(true);
        setSupport(actualSupport);
        setStatus(actualSupport.supported ? (handleRef.current ? 'connected' : 'disconnected') : 'unsupported');
      }
    });
    return () => { active = false; };
  }, []);

  const connect = useCallback(async (): Promise<FichaDirectoryHandle | null> => {
    const actualSupport = getFichaFolderSupport();
    if (!actualSupport.supported) { reportError(actualSupport.reason); setStatus('unsupported'); return null; }
    if (!readyRef.current) { reportError(WAIT_FOR_RESTORE); return null; }
    if (busyRef.current) { reportError('Conclua a seleção ou permissão de pasta que já está aberta.'); return null; }
    busyRef.current = true;
    const revision = ++revisionRef.current;
    reportError(null);
    setStatus('connecting');
    try {
      // Nothing asynchronous may precede this picker in the click handler.
      const selected = await selectFichaFolder();
      if (revision !== revisionRef.current) return null;
      if (!selected) {
        reportError(CANCELLED);
        setStatus(handleRef.current ? 'connected' : 'disconnected');
        return null;
      }
      handleRef.current = selected;
      setDirectoryName(selected.name);
      try {
        await persistFichaFolderHandle(selected);
        setWarning(null);
      } catch {
        setWarning(SESSION_WARNING);
      }
      setStatus('connected');
      return selected;
    } catch (failure) {
      reportError(folderErrorMessage(failure));
      setStatus('error');
      return null;
    } finally {
      busyRef.current = false;
    }
  }, [reportError]);

  const prepare = useCallback(async (): Promise<FichaFolderPreparation> => {
    const actualSupport = getFichaFolderSupport();
    if (!actualSupport.supported) return { reason: actualSupport.reason ?? 'A gravação na pasta não está disponível.' };
    // Restore on mount, never by awaiting IndexedDB during this user gesture.
    if (!readyRef.current) return { reason: WAIT_FOR_RESTORE };
    if (busyRef.current) return { reason: 'Conclua a seleção ou permissão de pasta que já está aberta.' };
    if (!handleRef.current) {
      const selected = await connect();
      return selected ? { handle: selected } : { reason: errorRef.current ?? CANCELLED };
    }
    const selected = handleRef.current;
    busyRef.current = true;
    reportError(null);
    setStatus('checking');
    try {
      if (!await ensureFolderWriteAccess(selected)) {
        reportError(DENIED);
        setStatus('error');
        return { reason: DENIED };
      }
      setStatus('connected');
      return { handle: selected };
    } catch (failure) {
      const reason = folderErrorMessage(failure);
      reportError(reason);
      setStatus('error');
      return { reason };
    } finally {
      busyRef.current = false;
    }
  }, [connect, reportError]);

  const forget = useCallback(async (): Promise<void> => {
    revisionRef.current++;
    handleRef.current = null;
    setDirectoryName(null);
    reportError(null);
    setWarning(null);
    setStatus(getFichaFolderSupport().supported ? 'disconnected' : 'unsupported');
    try {
      await forgetFichaFolderHandle();
    } catch {
      setWarning('A pasta foi desconectada nesta sessão, mas não foi possível apagar a configuração lembrada neste navegador.');
    }
  }, [reportError]);

  return { ready, supported: support.supported, reason: support.reason, directoryName, status, error, warning, connect, prepare, forget };
}
