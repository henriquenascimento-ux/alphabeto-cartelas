import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Smartphone, Monitor, CheckCircle2, HardDriveDownload, Share2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { downloadBlob } from '../utils/exportUtils';
import type { FichaState } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  fichas: FichaState[];
}

export const DownloadAppModal: React.FC<Props> = ({ isOpen, onClose, fichas }) => {
  const { isInstallable, isInstalled, isNative, isIOS, isInstalling, install } = usePWAInstall();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      setNotice('');
      dialog.showModal();
    } else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const handleInstall = async () => {
    const accepted = await install();
    setNotice(accepted ? 'Instalação solicitada. Conclua a confirmação no seu dispositivo.' : 'Você pode instalar depois pelo menu do navegador.');
  };

  const handleExportBackup = () => {
    try {
      const data = { exportDate: new Date().toISOString(), appName: 'ALPHABETO', fichasCount: fichas.length, fichas };
      downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `alphabeto-backup-${new Date().toISOString().slice(0, 10)}.json`);
      setNotice('Download do backup solicitado. Escolha onde salvar o arquivo.');
    } catch {
      setNotice('Não foi possível exportar o backup. Tente novamente.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="app-install-title"
      aria-describedby="app-install-description"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-xl max-h-[calc(100dvh-1.5rem)] rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 overflow-y-auto overscroll-contain"
    >
      <div className="p-5 sm:p-6">
        <header className="flex items-start gap-3 border-b border-zinc-100 pb-5 dark:border-zinc-800">
          <img src="/pwa-192x192.png?v=20261020-transparent" alt="" className="h-12 w-12 object-contain shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tracking-[0.15em] text-zinc-900 dark:text-zinc-200 uppercase">Sempre por perto</p>
            <h2 id="app-install-title" className="mt-1 text-xl font-bold tracking-tight">ALPHABETO no seu dispositivo</h2>
            <p id="app-install-description" className="mt-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">Acesse suas ferramentas pelo ícone do aplicativo. Escolha como instalar.</p>
          </div>
          <button autoFocus type="button" onClick={onClose} aria-label="Fechar instalação" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-black"><X className="h-5 w-5" /></button>
        </header>

        <div className="mt-5 space-y-4">
          {isInstalled && <p className="flex items-center gap-2 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-900 dark:bg-black/40 dark:text-zinc-200"><CheckCircle2 className="h-4 w-4 shrink-0" />{isNative ? 'Você já está usando o aplicativo ALPHABETO.' : 'ALPHABETO aberto pela tela inicial.'}</p>}

          <section aria-labelledby="android-install-title" className="rounded-xl border border-zinc-300 bg-zinc-50/60 p-4 dark:border-zinc-400/60 dark:bg-black/20">
            <div className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-zinc-900" /><h3 id="android-install-title" className="text-sm font-bold">Android</h3><span className="ml-auto text-[10px] font-semibold text-zinc-500">APK · 1.0.0</span></div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">Baixe o arquivo no celular e abra para instalar. Se o Android pedir, permita a instalação para o navegador usado no download.</p>
            <a href="/downloads/alphabeto-1.0.0.apk" download="ALPHABETO-1.0.0.apk" className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-black px-4 py-3 text-sm font-bold text-white hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"><Download className="h-4 w-4" />Baixar APK para Android</a>
            <p className="mt-2 text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-400">Android 8 ou superior, com Android System WebView atualizado. Precisa de internet.</p>
          </section>

          <section aria-labelledby="ios-install-title" className={`rounded-xl border p-4 ${isIOS ? 'border-zinc-300 dark:border-zinc-400' : 'border-zinc-200 dark:border-zinc-700'}`}>
            <div className="flex items-center gap-2"><Share2 className="h-4 w-4 text-zinc-900" /><h3 id="ios-install-title" className="text-sm font-bold">iPhone e iPad</h3><span className="ml-auto text-[10px] text-zinc-500">Tela de Início</span></div>
            <ol className="mt-3 list-inside list-decimal space-y-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              <li>Abra este site no <strong>Safari</strong>.</li>
              <li>Toque em <strong>Compartilhar</strong> e em <strong>Adicionar à Tela de Início</strong>.</li>
              <li>Se aparecer, ative <strong>Abrir como App da Web</strong> e toque em <strong>Adicionar</strong>.</li>
            </ol>
            <p className="mt-3 text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-400">Use iOS 18 ou superior para todas as funções de PDF. A instalação abre o ALPHABETO em uma janela própria.</p>
          </section>

          {!isNative && !isInstalled && <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
            <div className="flex items-center gap-2"><Monitor className="h-4 w-4 text-zinc-900" /><h3 className="text-sm font-bold">Instalar pelo navegador</h3></div>
            {isInstallable ? <button type="button" disabled={isInstalling} onClick={() => void handleInstall()} className="mt-3 w-full min-h-11 rounded-lg border border-zinc-300 px-3 py-2.5 text-xs font-bold text-zinc-900 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-400 dark:text-zinc-200 dark:hover:bg-black/30">{isInstalling ? 'Aguardando confirmação…' : 'Instalar neste dispositivo'}</button> : <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">No Chrome ou Edge, abra o menu do navegador e procure <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</p>}
          </section>}

          <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">Os aplicativos usam o site online e acompanham suas atualizações. A edição continua exigindo a liberação de acesso do ALPHABETO.</p>
          <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <button type="button" onClick={handleExportBackup} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 text-left text-xs font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"><span className="flex items-center gap-2"><HardDriveDownload className="h-4 w-4 shrink-0 text-zinc-900" />Backup das fichas carregadas (.json)</span><span className="shrink-0 text-[10px] text-zinc-500">{fichas.length} {fichas.length === 1 ? 'ficha' : 'fichas'}</span></button>
          </div>
          {notice && <p role="status" className="rounded-lg bg-zinc-100 p-3 text-xs leading-relaxed dark:bg-zinc-800">{notice}</p>}
        </div>
      </div>
    </dialog>
  );
};
