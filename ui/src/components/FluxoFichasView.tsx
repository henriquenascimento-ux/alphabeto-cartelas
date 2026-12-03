'use client';

import React, { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Plus, Save, Download, Copy, Trash2, FileText, Loader2, X } from 'lucide-react';
import { createFluxoFicha, parseFluxoFicha, fluxoStoredImageKey, isFluxoModelImage, FLUXO_STAGES, type FluxoFicha, type FluxoStage } from '../utils/fluxoFicha';
import { INDUSTRIAL_IMAGE_ACCEPT } from '../utils/industrialFichaImage';
import { readFluxoFichaImage } from '../utils/fluxoFichaImages';
import { readFluxoDraft, writeFluxoDraft } from '../utils/fluxoFichaDraft';
import { FluxoFichaSheet, type FluxoImageTarget } from './FluxoFichaSheet';
import { FluxoFichaWorkspace } from './FluxoFichaWorkspace';
import { fluxoFichaPageNavigation, type FluxoFichaPage } from '../utils/fluxoFichaPreview';
import { applyFluxoCatalogColor, type FluxoColorTarget } from '../utils/fluxoFichaChoices';
import type { Palette } from '../types';
import { FichaColorPickerModal } from './FichaColorPickerModal';

interface Props { isActive: boolean; isAdminUnlocked: boolean; onRequestAdminUnlock: () => void; onShowToast: (message: string, type?: 'success' | 'error' | 'info') => void; palettes: Palette[]; printerOverrides: Record<string, string>; activePrinterId: string; openRequest?: { id?: string; mode: 'open' | 'duplicate' | 'new'; token: number } | null; }
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
function ConfirmAction({ message, onCancel, onConfirm }: { message: string; onCancel: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => { dialog?.close(); }; }, []);
  return <dialog ref={ref} className="fluxo-confirm" aria-label="Confirmar ação" onCancel={event => { event.preventDefault(); onCancel(); }}><p>{message}</p><div><button autoFocus onClick={onCancel}>Cancelar</button><button className="fluxo-primary" onClick={onConfirm}>Continuar</button></div></dialog>;
}

export function FluxoFichasView({ isActive, isAdminUnlocked, onRequestAdminUnlock, onShowToast, palettes, printerOverrides, activePrinterId, openRequest }: Props) {
  const [project, setProject] = useState<FluxoFicha>(createFluxoFicha);
  const [id, setId] = useState(() => `fluxo-${crypto.randomUUID()}`);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pageKey, setPageKey] = useState('ficha');
  const [busy, setBusy] = useState('');
  const [ready, setReady] = useState(false);
  const [draftStatus, setDraftStatus] = useState('');
  const [confirm, setConfirm] = useState<{ message: string; action: () => void } | null>(null);
  const [pdfPreview, setPdfPreview] = useState<string | null>(null);
  const [colorTarget, setColorTarget] = useState<FluxoColorTarget | null>(null);
  const booted = useRef(false);
  const handledOpenRequest = useRef(0);
  const draftRevision = useRef(0);
  const imageRef = useRef<HTMLInputElement>(null);
  const imageTarget = useRef<FluxoImageTarget | null>(null);
  const pdfDialog = useRef<HTMLDialogElement>(null);
  const navigation = fluxoFichaPageNavigation(project, pageKey);
  const { tab, photoPage, key: currentPageKey } = navigation.current;
  const filename = `fluxo-ficha-${(project.fields.reference || 'nova-referencia').replace(/[^a-z0-9._-]/gi, '-')}`;
  const errorToast = useCallback((error: unknown) => onShowToast(error instanceof Error ? error.message : 'Não foi possível concluir. A ficha aberta foi preservada.', 'error'), [onShowToast]);
  const change = (next: FluxoFicha) => { setProject(next); setDirty(true); };
  const guard = (action: () => void) => { if (dirty) setConfirm({ message: 'Há alterações nesta ficha. Baixe o arquivo editável ou salve no site antes de trocar. Continuar e substituir a ficha aberta?', action }); else action(); };
  const install = (next: FluxoFicha, recordId = `fluxo-${crypto.randomUUID()}`, stamp: string | null = null, changed = true) => {
    setProject(next); setId(recordId); setUpdatedAt(stamp); setDirty(changed); setPageKey('ficha'); setColorTarget(null);
  };
  useEffect(() => { if (!isActive) setColorTarget(null); }, [isActive]);
  useEffect(() => {
    if (!isActive || booted.current) return; booted.current = true; setBusy('Recuperando rascunho');
    void readFluxoDraft().then(draft => {
      if (draft) {
        setProject(draft.project); setId(draft.id); setUpdatedAt(draft.updatedAt); setDirty(draft.dirty);
      }
    }).catch(error => setDraftStatus(error instanceof Error ? error.message : 'Rascunho indisponível. Baixe a ficha editável para guardar uma cópia.')).finally(() => { setReady(true); setBusy(''); });
  }, [isActive]);
  useEffect(() => {
    if (!ready) return;
    const revision = ++draftRevision.current; setDraftStatus('Salvando rascunho neste navegador…');
    const timer = setTimeout(() => {
      void writeFluxoDraft({ project, id, updatedAt, dirty }).then(() => { if (draftRevision.current === revision) setDraftStatus('Rascunho salvo neste navegador'); }).catch(error => { if (draftRevision.current === revision) setDraftStatus(error instanceof Error ? error.message : 'Rascunho não salvo. Baixe a ficha editável.'); });
    }, 500);
    return () => clearTimeout(timer);
  }, [ready, project, id, updatedAt, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => { if (pageKey !== currentPageKey) setPageKey(currentPageKey); }, [pageKey, currentPageKey]);
  useEffect(() => {
    if (!pdfPreview) return; pdfDialog.current?.showModal();
    return () => { URL.revokeObjectURL(pdfPreview); };
  }, [pdfPreview]);

  const applyImage = async (file: File, target: FluxoImageTarget) => {
    setBusy('Importando imagem');
    try {
      const src = await readFluxoFichaImage(file);
      setProject(previous => {
        const next = structuredClone(previous);
        if (target.kind === 'drawing') next.drawings[target.side] = src;
        else if (next.photos[target.index]) next.photos[target.index].src = src;
        return next;
      });
      setDirty(true); onShowToast('Imagem adicionada à ficha.');
    } catch (error) { errorToast(error); }
    finally { setBusy(''); }
  };
  const removeImage = (target: FluxoImageTarget) => {
    const next = structuredClone(project);
    if (target.kind === 'drawing') next.drawings[target.side] = null; else next.photos[target.index].src = null;
    change(next);
  };
  const openSaved = (recordId: string, duplicate = false) => guard(() => {
    void (async () => {
      setBusy('Abrindo referência');
      try {
        const response = await fetch(`/api/fluxo-fichas?id=${encodeURIComponent(recordId)}`, { cache: 'no-store' }); const result = await response.json();
        if (!response.ok || !result.entry) throw new Error(result.message || 'Não foi possível abrir esta referência.');
        const next = parseFluxoFicha(result.entry.project);
        if (duplicate) { next.fields.reference = ''; next.stage = 'Estilo'; install(next); onShowToast('Cópia aberta. Preencha uma nova referência para criar outro card.'); }
        else install(next, result.entry.id, result.entry.updatedAt, false);
      } catch (error) { errorToast(error); } finally { setBusy(''); }
    })();
  });
  const handleKanbanRequest = useEffectEvent(() => {
    if (!openRequest) return;
    handledOpenRequest.current = openRequest.token;
    if (openRequest.mode === 'new') guard(() => install(createFluxoFicha()));
    else if (openRequest.id) openSaved(openRequest.id, openRequest.mode === 'duplicate');
  });
  useEffect(() => {
    if (isActive && ready && !busy && openRequest && openRequest.token !== handledOpenRequest.current) handleKanbanRequest();
  }, [isActive, ready, busy, openRequest]);
  const duplicate = () => {
    const next = structuredClone(project); next.fields.reference = ''; next.stage = 'Estilo';
    guard(() => { install(next); onShowToast('Cópia criada. Digite a referência da nova peça.', 'info'); });
  };
  const save = async () => {
    if (!project.fields.reference.trim()) { setPageKey('ficha'); onShowToast('Preencha a referência da peça para salvar.', 'error'); return; }
    if (!isAdminUnlocked) { onRequestAdminUnlock(); onShowToast('Libere a edição para salvar na biblioteca compartilhada.', 'info'); return; }
    setBusy('Salvando referência');
    try {
      const snapshot = parseFluxoFicha(project); const images = new Map<string, string>();
      const storeImage = async (src: string | null): Promise<string | null> => {
        if (!src || fluxoStoredImageKey(src) || isFluxoModelImage(src)) return src;
        if (images.has(src)) return images.get(src)!;
        const image = await (await fetch(src)).blob();
        if (image.size > 10 * 1024 * 1024) throw new Error('Uma imagem excede 10 MB. Importe uma versão menor para salvar.');
        const body = new FormData(); body.set('id', id); body.set('image', image, 'ficha.png');
        const response = await fetch('/api/fluxo-fichas/assets', { method: 'POST', body }); const result = await response.json();
        if (!response.ok || typeof result.url !== 'string') throw new Error(result.message || 'Não foi possível salvar uma imagem.');
        images.set(src, result.url); return result.url;
      };
      snapshot.drawings.front = await storeImage(snapshot.drawings.front); snapshot.drawings.back = await storeImage(snapshot.drawings.back);
      for (const photo of snapshot.photos) photo.src = await storeImage(photo.src);
      const response = await fetch('/api/fluxo-fichas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, project: snapshot, expectedUpdatedAt: updatedAt }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.message || 'Não foi possível salvar a referência.');
      setProject(snapshot); setUpdatedAt(result.entry.updatedAt); setDirty(false); onShowToast('Referência salva na Biblioteca do Fluxo Ficha.');
    } catch (error) { errorToast(error); } finally { setBusy(''); }
  };
  const editable = async () => {
    setBusy('Preparando arquivo editável');
    try { const { fluxoPortableProject } = await import('../utils/fluxoFichaPdf'); const portable = await fluxoPortableProject(project); download(new Blob([JSON.stringify(portable, null, 2)], { type: 'application/json' }), `${filename}.fluxo.json`); onShowToast('Ficha editável baixada com as imagens.'); }
    catch (error) { errorToast(error); } finally { setBusy(''); }
  };
  const pdf = async (preview = false) => {
    setBusy('Gerando PDF completo');
    try { const { createFluxoPdf } = await import('../utils/fluxoFichaPdf'); const blob = await createFluxoPdf(project); if (preview) setPdfPreview(URL.createObjectURL(blob)); else { download(blob, `${filename}.pdf`); onShowToast('PDF completo da referência baixado.'); } }
    catch (error) { errorToast(error); } finally { setBusy(''); }
  };
  const removeSaved = () => {
    if (!updatedAt) return;
    if (!isAdminUnlocked) { onRequestAdminUnlock(); return; }
    setConfirm({ message: `Excluir a referência ${project.fields.reference} da biblioteca do site? A ficha aberta continuará disponível para baixar.`, action: () => {
      void (async () => {
        setBusy('Excluindo referência');
        try {
          const response = await fetch(`/api/fluxo-fichas?id=${encodeURIComponent(id)}&updatedAt=${encodeURIComponent(updatedAt)}`, { method: 'DELETE' }); const result = await response.json();
          if (!response.ok) throw new Error(result.message || 'Não foi possível excluir esta ficha.');
          setId(`fluxo-${crypto.randomUUID()}`); setUpdatedAt(null); setDirty(true); onShowToast('Referência excluída da biblioteca.');
        } catch (error) { errorToast(error); } finally { setBusy(''); }
      })();
    } });
  };
  const disabled = Boolean(busy) || !ready;
  const adjacent = (page: FluxoFichaPage, index: number) => ({ ...page, id: `${id}:${page.key}`, reference: project.fields.reference, project, index });
  if (!isActive) return null;
  return <section className="fluxo-fichas" aria-label="FLUXO FICHA" aria-busy={Boolean(busy)}>
    <FluxoFichaWorkspace activeId={`${id}:${currentPageKey}`} project={project} tab={tab} photoPage={photoPage} busy={disabled} index={navigation.index} count={navigation.count}
      previous={adjacent(navigation.previous, (navigation.index - 1 + navigation.count) % navigation.count)} next={adjacent(navigation.next, (navigation.index + 1) % navigation.count)}
      onPrevious={() => setPageKey(navigation.previous.key)} onNext={() => setPageKey(navigation.next.key)}
      actions={<><button disabled={disabled} onClick={() => guard(() => install(createFluxoFicha(), undefined, null, false))}><Plus /> Nova referência</button><button disabled={disabled} onClick={duplicate}><Copy /> Duplicar</button>{updatedAt && <button className="fluxo-delete-action" disabled={disabled} onClick={removeSaved}><Trash2 /> Excluir Ficha</button>}</>}
      exports={<><button disabled={disabled} onClick={() => void save()}><Save /> Salvar</button><button disabled={disabled} onClick={() => void pdf()}><Download /> Baixar PDF</button><button disabled={disabled} onClick={() => void editable()}><Download /> Editável</button></>}>
    <div className="fluxo-editor-card"><label className="fluxo-stage">Etapa <select aria-label="Etapa da referência" value={project.stage} disabled={disabled} onChange={event => change({ ...project, stage: event.target.value as FluxoStage })}>{FLUXO_STAGES.map(stage => <option key={stage}>{stage}</option>)}</select></label>
      <label className="fluxo-page-select">Página da referência<select aria-label="Página da referência" value={currentPageKey} disabled={disabled} onChange={event => setPageKey(event.target.value)}>{navigation.pages.map((page, index) => <option key={page.key} value={page.key}>{index + 1} · {page.label}</option>)}</select></label>
      {busy && <div className="fluxo-busy" role="status"><Loader2 />{busy}…</div>}
      {tab === 'fotos' && <div className="fluxo-photo-navigation"><span>Fotos {photoPage + 1} / {Math.max(1, Math.ceil(project.photos.length / 4))}</span><button disabled={disabled || project.photos.length >= 40} onClick={() => { change({ ...project, photos: [...project.photos, { src: null, caption: '' }] }); setPageKey(`fotos-${Math.floor(project.photos.length / 4)}`); }}><Plus /> Adicionar foto</button></div>}
      <div id="fluxo-sheet-panel" role="group" aria-label={navigation.current.label}><FluxoFichaSheet project={project} tab={tab} photoPage={photoPage} busy={disabled} presentation="form" onChange={change} onRequestImage={target => { imageTarget.current = target; imageRef.current?.click(); }} onRemoveImage={removeImage} onRequestColor={target => setColorTarget(target)} /></div>
      <div className="fluxo-actions fluxo-preview-pdf-action"><button disabled={disabled} onClick={() => void pdf(true)}><FileText /> Visualizar PDF completo</button></div>
    </div>
    <div className="fluxo-status"><span>{project.fields.reference || 'Nova referência'} · {updatedAt ? dirty ? 'Alterações pendentes no site' : 'Salva no site' : 'Ainda não salva no site'}</span><small role="status">{draftStatus}</small></div>
    </FluxoFichaWorkspace>
    <input ref={imageRef} type="file" accept={INDUSTRIAL_IMAGE_ACCEPT} hidden aria-label="Importar imagem FLUXO FICHA" onChange={event => { const file = event.target.files?.[0]; const target = imageTarget.current; event.target.value = ''; imageTarget.current = null; if (file && target) void applyImage(file, target); }} />
    <FichaColorPickerModal isOpen={Boolean(colorTarget)} nativeDialog onClose={() => setColorTarget(null)}
      onSelectColor={color => { if (!colorTarget || disabled) return; try { change(applyFluxoCatalogColor(project, colorTarget, color)); } catch (error) { errorToast(error); } }}
      palettes={palettes} printerOverrides={printerOverrides} activePrinterId={activePrinterId}
      title={`Escolher cor da cartela — ${project.colorParts[colorTarget?.part ?? 0] || 'Peça'}`} />
    {confirm && <ConfirmAction message={confirm.message} onCancel={() => setConfirm(null)} onConfirm={() => { const action = confirm.action; setConfirm(null); action(); }} />}
    {pdfPreview && <dialog ref={pdfDialog} className="fluxo-pdf-dialog" aria-label="Visualizar PDF completo" onCancel={event => { event.preventDefault(); setPdfPreview(null); }}><div><strong>PDF completo · {project.fields.reference || 'Nova referência'}</strong><a href={pdfPreview} download={`${filename}.pdf`}>Baixar PDF</a><button aria-label="Fechar PDF" onClick={() => setPdfPreview(null)}><X /></button></div><iframe title="Ficha completa em PDF" src={pdfPreview} /><p>Se o navegador não exibir o PDF, clique em Baixar PDF para abrir o arquivo.</p></dialog>}
  </section>;
}
