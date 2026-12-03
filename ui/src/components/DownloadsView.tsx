import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FileArchive, FileText, Upload, Trash2, X, LoaderCircle, Monitor } from 'lucide-react';
import { ExtensionPreview } from './ExtensionPreview';
import { extensionCover } from '../utils/extensionPreviews';

interface DownloadItem {
  id: string;
  title: string;
  description: string;
  version: string;
  url: string;
  filename: string;
  size: number;
  previewUrl?: string | null;
}
interface Props {
  isAdminUnlocked: boolean;
  onRequestAdminUnlock: () => void;
  onShowToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}
const MAXIMUM_BYTES = 25 * 1024 * 1024;
const MAXIMUM_PREVIEW_BYTES = 8 * 1024 * 1024;
const previewErrors: Record<string, string> = {
  preview_required: 'Escolha o index ou o ZIP da interface.',
  preview_too_large: 'A capa deve ter até 8 MB e até 12 MB após descompactar.',
  preview_too_many_files: 'O ZIP da capa deve conter até 200 arquivos.',
  preview_invalid_path: 'O ZIP da capa contém um caminho inválido. Envie a pasta da interface novamente.',
  preview_invalid_zip: 'Não foi possível ler o ZIP da capa. Confira o arquivo e tente novamente.',
  preview_index_required: 'O ZIP da capa precisa conter um index.html ou index.htm.',
  preview_invalid_type: 'Envie um index.html ou um ZIP com os arquivos da interface.',
  preview_changed: 'A capa foi alterada por outra pessoa. Atualize os downloads e tente novamente.',
};
const fileSize = (bytes: number) => bytes >= 1024 * 1024
  ? `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
  : `${Math.max(1, Math.ceil(bytes / 1024))} KB`;

export const DownloadsView: React.FC<Props> = ({ isAdminUnlocked, onRequestAdminUnlock, onShowToast }) => {
  const [files, setFiles] = useState<DownloadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedPreview, setSelectedPreview] = useState<File | null>(null);
  const [editingCover, setEditingCover] = useState<DownloadItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [version, setVersion] = useState('');
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const previewInputRef = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  const mutating = useRef(false);
  const requestVersion = useRef(0);

  const loadFiles = useCallback(async () => {
    const currentRequest = ++requestVersion.current;
    try {
      const response = await fetch('/api/downloads', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.files)) throw new Error('downloads_unavailable');
      if (mounted.current && !mutating.current && currentRequest === requestVersion.current) { setFiles(data.files); setLoadError(false); }
    } catch {
      if (mounted.current && !mutating.current && currentRequest === requestVersion.current) setLoadError(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    loadFiles();
    const refresh = () => loadFiles();
    const interval = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => {
      mounted.current = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [loadFiles]);

  const openUpload = (item?: DownloadItem) => {
    setEditingCover(item ?? null);
    setSelectedPreview(null); setSelectedFile(null); setUploadError('');
    setTitle(''); setDescription(''); setVersion('');
    if (inputRef.current) inputRef.current.value = '';
    if (previewInputRef.current) previewInputRef.current.value = '';
    setShowUpload(true);
    if (!isAdminUnlocked) onRequestAdminUnlock();
  };

  const choosePreview = (file: File | undefined) => {
    setUploadError('');
    if (!file) { setSelectedPreview(null); return; }
    if (!/\.(html?|zip)$/i.test(file.name) || !file.size || file.size > MAXIMUM_PREVIEW_BYTES) {
      setSelectedPreview(null);
      if (previewInputRef.current) previewInputRef.current.value = '';
      setUploadError(file.size > MAXIMUM_PREVIEW_BYTES ? 'A capa deve ter até 8 MB.' : 'Escolha um index.html ou um ZIP com a interface.');
      return;
    }
    setSelectedPreview(file);
  };

  const chooseFile = (file: File | undefined) => {
    setUploadError('');
    if (!file) { setSelectedFile(null); return; }
    if (file.size > MAXIMUM_BYTES || file.size === 0) {
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      setUploadError(file.size === 0 ? 'Escolha um arquivo que tenha conteúdo.' : 'O arquivo deve ter até 25 MB.');
      return;
    }
    setSelectedFile(file);
    setTitle(file.name);
  };

  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isAdminUnlocked) { onRequestAdminUnlock(); return; }
    if ((editingCover ? !selectedPreview : !selectedFile) || saving || removing) return;
    setSaving(true);
    mutating.current = true;
    requestVersion.current += 1;
    setUploadError('');
    try {
      const form = new FormData();
      if (selectedPreview) form.set('preview', selectedPreview);
      if (!editingCover && selectedFile) {
        form.set('file', selectedFile);
        form.set('title', title.trim() || selectedFile.name);
        form.set('description', description.trim());
        form.set('version', version.trim());
      }
      const response = await fetch(editingCover ? `/api/downloads?id=${encodeURIComponent(editingCover.id)}` : '/api/downloads', { method: editingCover ? 'PATCH' : 'POST', body: form });
      const data = await response.json();
      if (!response.ok || !data.file) {
        if (response.status === 401) onRequestAdminUnlock();
        throw new Error(response.status === 401 ? 'Libere a edição novamente e tente enviar.' : previewErrors[data.code] ?? (response.status === 413 ? 'O arquivo de download deve ter até 25 MB.' : 'Não foi possível enviar o arquivo. Tente novamente.'));
      }
      if (mounted.current) {
        setFiles(current => editingCover ? current.map(item => item.id === data.file.id ? data.file : item) : [data.file, ...current.filter(item => item.id !== data.file.id)]);
        setSelectedFile(null); setTitle(''); setDescription(''); setVersion('');
        setLoadError(false); setShowUpload(false);
        setSelectedPreview(null); setEditingCover(null);
        if (inputRef.current) inputRef.current.value = '';
        if (previewInputRef.current) previewInputRef.current.value = '';
        onShowToast(editingCover ? 'Capa da extensão atualizada.' : 'Arquivo disponível para download no site.');
      }
    } catch (error) {
      if (mounted.current) setUploadError(error instanceof Error ? error.message : 'Não foi possível enviar o arquivo. Tente novamente.');
    } finally {
      mutating.current = false;
      if (mounted.current) setSaving(false);
    }
  };

  const remove = async (item: DownloadItem) => {
    if (!isAdminUnlocked) { onRequestAdminUnlock(); return; }
    if (saving || removing) return;
    setRemoving(item.id);
    mutating.current = true;
    requestVersion.current += 1;
    try {
      const response = await fetch(`/api/downloads?id=${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      if (!response.ok && response.status !== 404) {
        if (response.status === 401) onRequestAdminUnlock();
        throw new Error('remove_failed');
      }
      if (mounted.current) {
        setFiles(current => current.filter(file => file.id !== item.id));
        setPendingDelete(null);
        onShowToast('Arquivo removido dos downloads.');
      }
    } catch {
      if (mounted.current) onShowToast('Não foi possível remover o arquivo. Tente novamente.', 'error');
    } finally {
      mutating.current = false;
      if (mounted.current) setRemoving(null);
    }
  };

  return (
    <div className="page-shell downloads-view space-y-6">
      <header className="page-heading">
        <div>
          <p className="page-eyebrow">ALPHABETO</p>
          <h1>Downloads</h1>
          <p className="max-w-xl">Conheça e experimente as interfaces antes de instalar. As ações nos documentos exigem a extensão instalada no Illustrator ou Photoshop.</p>
        </div>
        <button type="button" onClick={() => openUpload()}
          className="inline-flex items-center justify-center gap-2 bg-black hover:bg-black text-white text-sm font-bold px-5 py-3 rounded-xl">
          <Upload className="w-4 h-4" /> Adicionar arquivo
        </button>
      </header>

      {showUpload && isAdminUnlocked && (
        <form onSubmit={upload} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-black">{editingCover ? 'Definir capa da extensão' : 'Disponibilizar arquivo'}</h2>
            <button type="button" disabled={saving} onClick={() => setShowUpload(false)} aria-label="Fechar envio de arquivo" className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"><X className="w-5 h-5" /></button>
          </div>
          {editingCover && <p className="text-sm text-zinc-500 break-words">{editingCover.title}</p>}
          {!editingCover && <label className="block rounded-xl border border-dashed border-zinc-300 dark:border-zinc-400 p-4 bg-zinc-50/50 dark:bg-black/20">
            <span className="block font-bold text-sm mb-2">Escolher arquivo</span>
            <input ref={inputRef} type="file" required disabled={saving} onChange={event => chooseFile(event.target.files?.[0])}
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-black file:px-3 file:py-2 file:text-white file:font-bold" />
            <span className="block text-xs text-zinc-500 mt-2">Até 25 MB por arquivo. ZIP, ZXP, PDF, imagens e outros formatos.</span>
            {selectedFile && <span className="block mt-2 text-sm font-medium break-all">{selectedFile.name} · {fileSize(selectedFile.size)}</span>}
          </label>}
          <label className="block rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 p-4 bg-zinc-50 dark:bg-zinc-950/50">
            <span className="flex items-center gap-2 font-bold text-sm mb-2"><Monitor className="w-4 h-4 text-zinc-500" /> Interface como capa {!editingCover && <span className="font-normal text-zinc-500">(opcional)</span>}</span>
            <input ref={previewInputRef} type="file" accept=".html,.htm,.zip" required={!!editingCover} disabled={saving} onChange={event => choosePreview(event.target.files?.[0])}
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-700 file:px-3 file:py-2 file:text-white file:font-bold" />
            <span className="block text-xs text-zinc-500 mt-2">Envie o index.html. Se ele usa CSS, JavaScript ou imagens separados, envie um ZIP com o index e essas pastas. Até 8 MB; a prévia ficará acima do botão de download.</span>
            {selectedPreview && <span className="block mt-2 text-sm font-medium break-all">{selectedPreview.name} · {fileSize(selectedPreview.size)}</span>}
          </label>
          {!editingCover && <><div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-4">
            <label className="block text-sm font-bold">Nome no site
              <input value={title} onChange={event => setTitle(event.target.value)} maxLength={180} disabled={saving} placeholder="Nome do arquivo"
                className="mt-2 block w-full rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-2.5 bg-transparent font-normal focus:outline-black" />
            </label>
            <label className="block text-sm font-bold">Versão <span className="font-normal text-zinc-500">(opcional)</span>
              <input value={version} onChange={event => setVersion(event.target.value)} maxLength={40} disabled={saving} placeholder="Ex.: 1.0"
                className="mt-2 block w-full rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-2.5 bg-transparent font-normal focus:outline-black" />
            </label>
          </div>
          <label className="block text-sm font-bold">Descrição <span className="font-normal text-zinc-500">(opcional)</span>
            <textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={1200} disabled={saving} rows={3} placeholder="O que este arquivo contém?"
              className="mt-2 block w-full rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-2.5 bg-transparent font-normal focus:outline-black" />
          </label></>}
          {uploadError && <p role="alert" className="text-sm text-zinc-900 dark:text-zinc-200">{uploadError}</p>}
          <button type="submit" disabled={(editingCover ? !selectedPreview : !selectedFile) || saving || !!removing} className="inline-flex items-center justify-center gap-2 bg-black hover:bg-black disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold px-5 py-3 rounded-xl">
            {saving ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {saving ? 'Enviando…' : editingCover ? 'Salvar capa' : 'Disponibilizar no site'}
          </button>
        </form>
      )}

      {!isAdminUnlocked && <p className="text-sm text-zinc-500 dark:text-zinc-400">Libere a edição no cadeado para enviar e remover arquivos.</p>}
      {loading && <p role="status" className="text-sm text-zinc-500 flex items-center gap-2"><LoaderCircle className="w-4 h-4 animate-spin" /> Carregando arquivos…</p>}
      {loadError && <div role="alert" className="rounded-xl border border-zinc-300 dark:border-zinc-400 p-4 text-sm">Não foi possível atualizar os downloads. <button type="button" onClick={loadFiles} className="text-zinc-900 font-bold underline">Tentar novamente</button></div>}
      {!loading && !loadError && files.length === 0 && <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center">
        <FileText className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
        <p className="font-bold">Nenhum arquivo disponível</p>
        <p className="text-sm text-zinc-500 mt-1">Os arquivos enviados pela equipe aparecerão aqui.</p>
      </div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-4 gap-4">
        {files.map(item => {
          const Icon = /\.(zip|zxp|rar|7z)$/i.test(item.filename) ? FileArchive : FileText;
          const cover = extensionCover(item.filename, item.previewUrl);
          const displayTitle = item.title === item.filename && cover ? cover.title : item.title;
          const displayVersion = item.version || cover?.version;
          return <article key={item.id} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl flex flex-col shadow-xs">
            <div className="flex items-start justify-between gap-2 p-3 pb-2">
              <div className="min-w-0">
                {cover && <p className="text-[10px] uppercase tracking-widest font-bold text-zinc-900 mb-1">ALPHABETO · Extensão</p>}
                <h2 className="font-black text-lg text-zinc-900 dark:text-white break-words">{displayTitle}</h2>
                {(item.description || cover?.description) && <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 break-words">{item.description || cover?.description}</p>}
              </div>
              <div className="flex items-center gap-2">
                {displayVersion && <span className="text-xs font-bold text-zinc-500 whitespace-nowrap">v{displayVersion}</span>}
                {isAdminUnlocked && <button type="button" onClick={() => setPendingDelete(item.id)} disabled={!!removing || saving} aria-label={`Remover ${item.title}`} title="Remover arquivo" className="p-2 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-50 dark:hover:bg-black/40 rounded-lg disabled:opacity-50"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
            <div className="px-3">
              {cover ? <ExtensionPreview title={displayTitle} previews={cover.previews} downloadUrl={item.url} filename={item.filename} />
                : <div className="h-24 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 flex flex-col items-center justify-center gap-2 text-zinc-400"><Icon className="w-8 h-8" /><p className="text-xs font-bold uppercase tracking-wider">Arquivo para download</p></div>}
            </div>
            <a href={item.url} download={item.filename} className="mx-3 mt-2 inline-flex items-center justify-center gap-2 bg-black hover:bg-black text-white text-sm font-bold px-4 py-3 rounded-xl"><Download className="w-4 h-4" /> {cover ? 'Baixar extensão' : 'Baixar arquivo'}</a>
            <div className="px-3 pt-2 pb-3 space-y-2">
              <p className="text-xs text-zinc-500 break-all">{item.filename} · {fileSize(item.size)}</p>
              {isAdminUnlocked && <button type="button" onClick={() => openUpload(item)} disabled={saving || !!removing}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500 hover:text-zinc-900 disabled:opacity-50"><Upload className="w-3.5 h-3.5" /> {cover ? 'Trocar index da capa' : 'Adicionar index como capa'}</button>}
            </div>
            {isAdminUnlocked && pendingDelete === item.id && <div className="mx-3 mb-3 rounded-xl bg-zinc-50 dark:bg-black/30 p-3 text-sm space-y-2">
              <p>Remover este arquivo do site?</p>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => remove(item)} disabled={!!removing || saving} className="text-zinc-900 dark:text-zinc-200 font-bold disabled:opacity-50">{removing === item.id ? 'Removendo…' : 'Remover arquivo'}</button>
                <button type="button" onClick={() => setPendingDelete(null)} disabled={!!removing} className="font-medium">Cancelar</button>
              </div>
            </div>}
          </article>;
        })}
      </div>

    </div>
  );
};
