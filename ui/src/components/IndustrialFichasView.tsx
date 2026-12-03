'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FilePlus2, FolderOpen, Save, Download, FileText, Copy, Trash2, Printer, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { SIZE_GROUPS, industrialImageSources, createIndustrialProject, parseIndustrialProject, updateIndustrialField, copyIndustrialFields, desktopIndustrialPayload, industrialPageKeys, printSequence, type IndustrialFields, type IndustrialGroupId, type IndustrialProject } from '../utils/industrialFicha';
import { IndustrialStorageError, readIndustrialResponse, saveIndustrialProject, type IndustrialLibraryEntry, type SavedIndustrialEntry } from '../utils/industrialFichaStorage';
import { industrialPdf, industrialProjectWithPngImages, loadIndustrialImage } from '../utils/industrialFichaRender';
import { INDUSTRIAL_IMAGE_ACCEPT, readIndustrialFichaImage, type IndustrialImageInfo } from '../utils/industrialFichaImage';
import { captureIndustrialImage } from '../utils/captureIndustrialImage';
import { IndustrialFichaSheet } from './IndustrialFichaSheet';

interface Props { isActive: boolean; isAdminUnlocked: boolean; openRequest?: { id: string } | null; onSaved?: (entry: SavedIndustrialEntry) => void; onOpenLibrary?: () => void; onRequestAdminUnlock: () => void; onShowToast: (message: string, type?: 'success' | 'error' | 'info') => void; }
const download = (blob: Blob, filename: string) => { const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); };
const imageFileSize = (bytes: number) => `${(bytes / (bytes < 1024 * 1024 ? 1024 : 1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${bytes < 1024 * 1024 ? 'KB' : 'MB'}`;

function createIndustrialId(): string {
  if (typeof crypto.randomUUID === 'function') return `industrial-${crypto.randomUUID()}`;
  // The HTTP development preview exposes getRandomValues but not randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `industrial-${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function ConfirmAction({ message, onCancel, onConfirm }: { message: string; onCancel: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => { dialog?.close(); }; }, []);
  return <dialog ref={ref} className="industrial-confirm" aria-label="Confirmar ação" onCancel={event => { event.preventDefault(); onCancel(); }}>
    <p>{message}</p><div><button autoFocus onClick={onCancel}>Cancelar</button><button className="industrial-primary" onClick={onConfirm}>Continuar</button></div>
  </dialog>;
}

export function IndustrialFichasView({ isActive, isAdminUnlocked, openRequest, onSaved, onOpenLibrary, onRequestAdminUnlock, onShowToast }: Props) {
  const [project, setProject] = useState<IndustrialProject>(createIndustrialProject);
  const [page, setPage] = useState(project.imported_pdf ? 'pdf-0' : '2');
  const [id, setId] = useState(createIndustrialId);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [entries, setEntries] = useState<IndustrialLibraryEntry[]>([]);
  const [libraryError, setLibraryError] = useState('');
  const [entriesLoaded, setEntriesLoaded] = useState(false);
  const [confirm, setConfirm] = useState<{ message: string; action: () => void } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const imageTargetRef = useRef<{ group: IndustrialGroupId; page: string } | null>(null);
  const conversionRef = useRef<AbortController | null>(null);
  const [imageInfo, setImageInfo] = useState<IndustrialImageInfo | null>(null);
  useEffect(() => () => conversionRef.current?.abort(), []);
  const uploadedImages = useRef(new Map<string, string>());
  const handledOpenRequest = useRef<Props['openRequest']>(null);
  const groupId = project.active_group;
  const group = project.groups[groupId];
  const pdf = project.imported_pdf;
  const keys = pdf ? pdf.pages.map((_, index) => `pdf-${index}`) : industrialPageKeys(groupId);
  const pdfIndex = Math.max(0, keys.indexOf(page));
  const imageSrc = page === 'rapport' ? group.rapport : group.sizes[page];
  const filename = `ficha-industrial-${(group.fields_by_page[SIZE_GROUPS[groupId][0]].reference || 'sem-referencia').replace(/[^a-z0-9._-]/gi, '-')}-${groupId}`;
  const toastError = useCallback((message: string) => onShowToast(message, 'error'), [onShowToast]);
  const mutate = (next: IndustrialProject) => { setProject(next); setDirty(true); };
  const guard = useCallback((action: () => void, message = 'Esta ficha tem alterações. Deseja continuar e descartar as alterações que ainda não foram salvas?') => { if (dirty) setConfirm({ message, action }); else action(); }, [dirty]);
  const refreshEntries = useCallback(async () => {
    try {
      const result = await readIndustrialResponse<{ entries: IndustrialLibraryEntry[] }>(await fetch('/api/industrial-fichas', { cache: 'no-store' }), 'As fichas salvas estão indisponíveis. Você pode continuar criando e baixar sua ficha.');
      if (!Array.isArray(result.entries)) throw new Error('Não foi possível carregar as fichas salvas.');
      setEntries(result.entries); setLibraryError(''); setEntriesLoaded(true);
    } catch (reason) { setLibraryError(reason instanceof Error ? reason.message : 'Não foi possível carregar as fichas salvas.'); setEntriesLoaded(true); }
  }, []);
  useEffect(() => { if (isActive) void refreshEntries(); }, [isActive, refreshEntries]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const applyImage = useCallback(async (file: File, targetGroup: IndustrialGroupId, targetPage: string) => {
    const controller = new AbortController(); conversionRef.current = controller;
    let info: IndustrialImageInfo | undefined;
    const src = await readIndustrialFichaImage(file, { onProgress: setBusy, signal: controller.signal, onComplete: value => { info = value; } });
    if (controller.signal.aborted) return;
    setProject(previous => {
      const next = structuredClone(previous);
      if (targetPage === 'rapport') next.groups[targetGroup].rapport = src; else next.groups[targetGroup].sizes[targetPage] = src;
      return next;
    });
    setImageInfo(info || null);
    setDirty(true); onShowToast(/\.pdf$/i.test(file.name) ? 'Primeira página do PDF adicionada à ficha.' : /\.(psd|psb|tiff?)$/i.test(file.name) ? 'Arquivo convertido e compactado em PNG. Imagem adicionada à ficha.' : 'Imagem adicionada à ficha.');
  }, [onShowToast]);
  const importImage = useCallback(async (file: File, target?: { group: IndustrialGroupId; page: string }) => {
    if (busy || conversionRef.current) return;
    const targetGroup = target?.group || groupId; const targetPage = target?.page || page;
    if (targetPage === 'todos') { onShowToast('Escolha um tamanho ou a aba Rapport para importar a imagem. O resumo é montado automaticamente.', 'info'); return; }
    setBusy('Importando imagem');
    try { await applyImage(file, targetGroup, targetPage); }
    catch (reason) { if (reason instanceof DOMException && reason.name === 'AbortError') onShowToast('Conversão cancelada. A imagem anterior foi mantida.', 'info'); else toastError(reason instanceof Error ? reason.message : 'Não foi possível abrir a imagem.'); }
    finally { conversionRef.current = null; setBusy(''); }
  }, [busy, page, groupId, applyImage, onShowToast, toastError]);
  const captureImage = async () => {
    if (busy || page === 'todos' || page === 'rapport') return;
    const targetGroup = groupId; const targetPage = page; setBusy('Capturando encaixe');
    try { await applyImage(await captureIndustrialImage(), targetGroup, targetPage); }
    catch (reason) {
      if (reason && typeof reason === 'object' && 'name' in reason && ['NotAllowedError', 'AbortError'].includes(String(reason.name))) onShowToast('Captura cancelada. Você pode importar um print ou colar com Ctrl+V.', 'info');
      else toastError(reason instanceof Error ? reason.message : 'Não foi possível capturar a imagem.');
    } finally { conversionRef.current = null; setBusy(''); }
  };
  const requestImage = (targetPage = page) => { imageTargetRef.current = { group: groupId, page: targetPage }; imageRef.current?.click(); };
  const clearImage = () => {
    if (busy || page === 'todos') return;
    setProject(previous => { const next = structuredClone(previous); if (page === 'rapport') next.groups[groupId].rapport = null; else next.groups[groupId].sizes[page] = null; return next; });
    setDirty(true);
  };
  useEffect(() => {
    if (!isActive || confirm || pdf) return;
    const paste = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.items || [])].find(item => item.kind === 'file' && item.type.startsWith('image/'))?.getAsFile();
      if (file) { event.preventDefault(); void importImage(file); }
    };
    document.addEventListener('paste', paste); return () => document.removeEventListener('paste', paste);
  }, [isActive, importImage, confirm, pdf]);

  const chooseGroup = (next: IndustrialGroupId) => { setProject(previous => ({ ...previous, active_group: next })); setPage(SIZE_GROUPS[next][0]); };
  const edit = (key: keyof IndustrialFields, value: string) => { setProject(previous => updateIndustrialField(previous, groupId, page, key, value)); setDirty(true); };
  const newFicha = () => guard(() => { uploadedImages.current.clear(); setProject(createIndustrialProject()); setPage('2'); setId(createIndustrialId()); setUpdatedAt(null); setDirty(false); });
  const openProject = async (file: File) => {
    if (busy || conversionRef.current) return;
    if (file.size > 100 * 1024 * 1024) { toastError('Use um PDF ou uma ficha editável de até 100 MB.'); return; }
    setBusy('Abrindo ficha');
    try {
      const controller = new AbortController(); conversionRef.current = controller;
      const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
      const parsed = isPdf
        ? await (await import('../utils/industrialFichaPdfImport')).readIndustrialFichaPdf(file, { signal: controller.signal, onProgress: setBusy })
        : parseIndustrialProject(JSON.parse(await file.text()));
      if (!isPdf) for (const src of new Set(industrialImageSources(parsed))) await loadIndustrialImage(src);
      if (controller.signal.aborted) throw new DOMException('Importação cancelada.', 'AbortError');
      guard(() => { uploadedImages.current.clear(); setProject(parsed); setPage(parsed.imported_pdf ? 'pdf-0' : SIZE_GROUPS[parsed.active_group][0]); setId(createIndustrialId()); setUpdatedAt(null); setDirty(true); setImageInfo(null); onShowToast(parsed.imported_pdf ? `PDF importado com ${parsed.imported_pdf.pages.length} páginas. Use Salvar na Biblioteca para guardar a ficha.` : 'Ficha editável aberta.'); });
    } catch (reason) { if (reason instanceof DOMException && reason.name === 'AbortError') onShowToast('Importação cancelada. A ficha anterior foi mantida.', 'info'); else toastError(reason instanceof Error ? reason.message : 'Não foi possível abrir a ficha.'); }
    finally { conversionRef.current = null; setBusy(''); }
  };
  const openSaved = useCallback((entryId: string) => guard(() => {
    void (async () => {
      setBusy('Abrindo ficha');
      try {
        const result = await readIndustrialResponse<{ entry: SavedIndustrialEntry }>(await fetch(`/api/industrial-fichas?id=${encodeURIComponent(entryId)}`, { cache: 'no-store' }), 'Não foi possível abrir esta ficha.');
        if (result.entry?.id !== entryId) throw new Error('Não foi possível abrir esta ficha.');
        const parsed = parseIndustrialProject(result.entry.project);
        uploadedImages.current.clear(); setProject(parsed); setPage(parsed.imported_pdf ? 'pdf-0' : SIZE_GROUPS[parsed.active_group][0]); setId(result.entry.id); setUpdatedAt(result.entry.updatedAt); setDirty(false);
      } catch (reason) { toastError(reason instanceof Error ? reason.message : 'Não foi possível abrir esta ficha.'); }
      finally { setBusy(''); }
    })();
  }), [guard, toastError]);
  useEffect(() => {
    if (!isActive || busy || !openRequest || handledOpenRequest.current === openRequest) return;
    handledOpenRequest.current = openRequest;
    openSaved(openRequest.id);
  }, [isActive, busy, openRequest, openSaved]);
  const saveOnSite = async () => {
    if (busy) return;
    if (!isAdminUnlocked) { onRequestAdminUnlock(); onShowToast('Libere a edição para salvar na biblioteca compartilhada.', 'info'); return; }
    setBusy('Salvando ficha');
    try {
      const entry = await saveIndustrialProject({ id, project, expectedUpdatedAt: updatedAt, cache: uploadedImages.current, onProgress: (current, total) => setBusy(`Salvando imagem ${current} de ${total}`) });
      uploadedImages.current.clear(); setProject(entry.project); setUpdatedAt(entry.updatedAt); setDirty(false);
      onSaved?.(entry); await refreshEntries(); onShowToast(`Ficha ${entry.reference || 'industrial'} salva e confirmada na Biblioteca.`);
    } catch (reason) { if (reason instanceof IndustrialStorageError && reason.status === 401) onRequestAdminUnlock(); toastError(reason instanceof Error ? reason.message : 'Não foi possível salvar a ficha. Seus dados continuam na ficha aberta.'); }
    finally { setBusy(''); }
  };
  const exportEditable = async () => {
    setBusy('Preparando ficha editável');
    try { const ready = await industrialProjectWithPngImages(project); download(new Blob([JSON.stringify(desktopIndustrialPayload(ready), null, 2)], { type: 'application/json' }), `${filename}.ficha.json`); onShowToast(pdf ? 'Arquivo da ficha PDF baixado.' : 'Ficha editável baixada.'); }
    catch (reason) { toastError(reason instanceof Error ? reason.message : 'Não foi possível exportar a ficha.'); }
    finally { setBusy(''); }
  };
  const exportPdf = async (currentOnly = false, print = false) => {
    setBusy(print ? 'Preparando impressão' : 'Gerando PDF');
    try {
      const blob = await industrialPdf(project, groupId, currentOnly ? page : undefined);
      download(blob, `${filename}${currentOnly ? `-${page}` : ''}.pdf`);
      onShowToast(print ? 'PDF pronto. Abra o arquivo baixado e escolha Imprimir.' : pdf ? 'PDF baixado.' : 'PDF A4 baixado.');
    } catch (reason) { toastError(reason instanceof Error ? reason.message : 'Não foi possível gerar o PDF.'); }
    finally { setBusy(''); }
  };
  const requestPdf = (currentOnly = false, print = false) => {
    const missing = currentOnly ? (page === 'todos' ? [...Object.values(group.sizes), group.rapport].some(src => !src) : !imageSrc) : [...Object.values(group.sizes), group.rapport].some(src => !src);
    if (missing && !pdf) setConfirm({ message: 'Há tamanhos ou rapport sem imagem. Deseja gerar o PDF mesmo assim?', action: () => { void exportPdf(currentOnly, print); } });
    else void exportPdf(currentOnly, print);
  };
  const deleteSaved = () => {
    if (!isAdminUnlocked) { onRequestAdminUnlock(); return; }
    setConfirm({ message: 'Excluir esta ficha da biblioteca compartilhada? A exclusão vale para todos os usuários do site.', action: () => {
      void (async () => {
        setBusy('Excluindo ficha');
        try { await readIndustrialResponse(await fetch(`/api/industrial-fichas?id=${encodeURIComponent(id)}`, { method: 'DELETE' }), 'Não foi possível excluir.'); uploadedImages.current.clear(); setUpdatedAt(null); setId(createIndustrialId()); setDirty(true); await refreshEntries(); onShowToast('Ficha removida da biblioteca. A ficha aberta continua disponível para baixar.'); }
        catch (reason) { toastError(reason instanceof Error ? reason.message : 'Não foi possível excluir.'); }
        finally { setBusy(''); }
      })();
    } });
  };
  if (!isActive) return null;
  return <section className="industrial-fichas page-shell" aria-label="Fichas industriais" aria-busy={Boolean(busy)}>
    <header className="industrial-heading page-heading"><div><h1>Fichas industriais</h1><p>{dirty ? 'Alterações ainda não salvas no site' : updatedAt ? 'Ficha salva no site' : 'Nova ficha'}<span>{pdf ? ' · PDF importado' : ' · Formato A4'}</span></p></div>
      <div className="industrial-actions page-heading-actions"><button onClick={newFicha} disabled={Boolean(busy)}><FilePlus2 /> Nova ficha</button><button onClick={() => fileRef.current?.click()} disabled={Boolean(busy)}><FolderOpen /> Abrir arquivo</button><button onClick={() => void exportEditable()} disabled={Boolean(busy)}><Download /> {pdf ? 'Baixar arquivo da ficha' : 'Baixar editável'}</button><button className="industrial-primary" onClick={() => void saveOnSite()} disabled={Boolean(busy)}><Save /> Salvar na Biblioteca</button>{updatedAt && onOpenLibrary && <button onClick={onOpenLibrary} disabled={Boolean(busy)}><FolderOpen /> Ver na Biblioteca</button>}</div>
    </header>
    <input ref={fileRef} type="file" accept=".ficha.json,.json,.pdf,application/pdf" hidden aria-label="Abrir ficha editável ou PDF" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void openProject(file); }} />
    <input ref={imageRef} type="file" accept={INDUSTRIAL_IMAGE_ACCEPT} hidden aria-label="Importar imagem da ficha" onChange={event => { const file = event.target.files?.[0]; const target = imageTargetRef.current; imageTargetRef.current = null; event.target.value = ''; if (file) void importImage(file, target || undefined); }} />
    <div className="industrial-library"><label><FolderOpen /><span>Fichas salvas</span><select aria-label="Fichas industriais salvas" value={updatedAt ? id : ''} disabled={Boolean(busy)} onChange={event => { if (event.target.value) openSaved(event.target.value); }}><option value="">{entriesLoaded ? entries.length ? 'Escolha uma ficha' : 'Nenhuma ficha salva' : 'Carregando fichas...'}</option>{entries.map(entry => <option key={entry.id} value={entry.id}>{entry.reference || 'Sem referência'} — {entry.title || 'Sem nome'}</option>)}</select></label>{updatedAt && <button className="industrial-delete" onClick={deleteSaved} disabled={Boolean(busy)}><Trash2 /> Excluir ficha</button>}{libraryError && <p role="alert">{libraryError} <button onClick={() => void refreshEntries()}>Tentar novamente</button></p>}</div>
    <div className="industrial-navigation">{!pdf && <div className="industrial-groups" role="group" aria-label="Grupo de tamanhos">{(Object.keys(SIZE_GROUPS) as IndustrialGroupId[]).map(key => <button key={key} aria-pressed={groupId === key} className={groupId === key ? 'is-selected' : ''} disabled={Boolean(busy)} onClick={() => chooseGroup(key)}>{SIZE_GROUPS[key].join(' · ')}</button>)}</div>}<div className="industrial-pages" role="tablist" aria-label="Páginas da ficha">{keys.map(key => <button role="tab" key={key} aria-selected={page === key} className={page === key ? 'is-selected' : ''} disabled={Boolean(busy)} onClick={() => setPage(key)}>{pdf ? `Página ${keys.indexOf(key) + 1}` : key === 'todos' ? 'Todos + rapport' : key === 'rapport' ? 'Rapport' : key}<span className={(key === 'todos' ? Object.values(group.sizes).every(Boolean) && group.rapport : key === 'rapport' ? group.rapport : group.sizes[key]) ? 'has-image' : ''} /></button>)}</div></div>
    {busy && <div className="industrial-busy" role="status"><Loader2 className="industrial-spin" />{busy}...{conversionRef.current && <button type="button" onClick={() => conversionRef.current?.abort()}>Cancelar conversão</button>}</div>}
    {!pdf && imageInfo && <p className="industrial-conversion-info" role="status">PNG pronto: {imageFileSize(imageInfo.originalBytes)} → {imageFileSize(imageInfo.outputBytes)} · {imageInfo.width} × {imageInfo.height} px</p>}
    {pdf && <div className="industrial-pdf-details">
      <p><strong>{pdf.name}</strong> · {pdf.pages.length} páginas. Conteúdo preservado como documento; os campos internos do PDF não são editáveis.</p>
      <label>Referência na Biblioteca<input value={group.fields_by_page[SIZE_GROUPS[groupId][0]].reference} disabled={Boolean(busy)} maxLength={200} onChange={event => { setProject(previous => updateIndustrialField(previous, groupId, SIZE_GROUPS[groupId][0], 'reference', event.target.value)); setDirty(true); }} /></label>
      <label>Nome na Biblioteca<input value={group.fields_by_page[SIZE_GROUPS[groupId][0]].description} disabled={Boolean(busy)} maxLength={200} onChange={event => { setProject(previous => updateIndustrialField(previous, groupId, SIZE_GROUPS[groupId][0], 'description', event.target.value)); setDirty(true); }} /></label>
    </div>}
    <div className="industrial-sheet-workspace">
      <div className="industrial-sheet-toolbar">
        <div className="industrial-page-step"><button aria-label="Ficha anterior" disabled={keys.indexOf(page) === 0 || Boolean(busy)} onClick={() => setPage(keys[keys.indexOf(page) - 1])}><ChevronLeft /></button><span>{keys.indexOf(page) + 1} / {keys.length}</span><button aria-label="Próxima ficha" disabled={keys.indexOf(page) === keys.length - 1 || Boolean(busy)} onClick={() => setPage(keys[keys.indexOf(page) + 1])}><ChevronRight /></button></div>
        <div className="industrial-actions">
          {!pdf && <button type="button" disabled={Boolean(busy)} onClick={() => setConfirm({ message: 'Copiar todos os campos desta página para as demais fichas deste grupo? As imagens de cada tamanho serão preservadas.', action: () => { mutate(copyIndustrialFields(project, groupId, page)); onShowToast('Campos copiados para todas as fichas do grupo.'); } })}><Copy /> Copiar campos</button>}
          <button onClick={() => requestPdf(true)} disabled={Boolean(busy)}><FileText /> PDF desta ficha</button><button onClick={() => requestPdf(false, true)} disabled={Boolean(busy)}><Printer /> Imprimir</button><button className="industrial-primary" onClick={() => requestPdf()} disabled={Boolean(busy)}><Download /> PDF · {pdf ? pdf.pages.length : printSequence(groupId).length} páginas</button>
        </div>
      </div>
      <div className="industrial-sheet-scroll">{pdf ? <img className="industrial-pdf-page" src={pdf.pages[pdfIndex].image} alt={`Página ${pdfIndex + 1} do PDF importado`} style={{ aspectRatio: `${pdf.pages[pdfIndex].width} / ${pdf.pages[pdfIndex].height}` }} /> : <IndustrialFichaSheet project={project} page={page} busy={Boolean(busy)} onEdit={edit} onImportImage={() => requestImage()} onImportRapport={() => requestImage('rapport')} onCaptureImage={() => void captureImage()} onClearImage={clearImage} onChoosePage={setPage} onDropImage={file => void importImage(file)} />}</div>
      <p className="industrial-print-note">{pdf ? 'Todas as páginas são salvas na Biblioteca. “PDF desta ficha” baixa a página selecionada; “PDF” baixa o documento completo.' : <>Para abrir uma ficha completa em PDF, use “Abrir arquivo” (até 100 MB e 40 páginas). Arraste um arquivo para o encaixe ou cole com Ctrl+V. PNG, JPG, WEBP, PSD, PSB, TIFF ou PDF. PSD, PSB e TIFF acima de 100 MB são convertidos no seu dispositivo: redução para 10% das dimensões e PNG de até 4 MB para a ficha. Somente a imagem compactada é enviada ao salvar. PDF A4 a 300 dpi: uma página por tamanho + 3 cópias de “Todos + rapport” + 3 cópias do rapport.</>}</p>
    </div>
    {confirm && <ConfirmAction message={confirm.message} onCancel={() => setConfirm(null)} onConfirm={() => { const action = confirm.action; setConfirm(null); action(); }} />}
  </section>;
}
