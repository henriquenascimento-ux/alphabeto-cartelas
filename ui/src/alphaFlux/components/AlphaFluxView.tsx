'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, RefreshCw, Plus, Star, Users, X, FileText, Download, ArrowRight, MessageSquare, History, AlertTriangle, SlidersHorizontal } from 'lucide-react';
import { KanbanBoard } from './KanbanBoard';
import { CommentsModal } from './CommentsModal';
import { HistoryModal } from './HistoryModal';
import { ContratempoModal } from './ContratempoModal';
import { ColumnModal, type ColumnModalMode } from './ColumnModal';
import { PersonalizarColunasModal } from './PersonalizarColunasModal';
import { AvatarCustomizerModal } from './AvatarCustomizerModal';
import { ColecaoPlanejadoRealizadoModal } from './reports/ColecaoPlanejadoRealizadoModal';
import { defaultAlphaConfig, rankBeforeCard, sameStaffName, type AlphaCard, type AlphaConfig, type Workflow } from '../workflow';
import { StaffContext } from '../StaffContext';
import type { ReferenceItem, SectorConfig, UserColumnPreferences, MovementRecord } from '../types';
import { parseFluxoFicha } from '../../utils/fluxoFicha';

interface Props {
  isActive: boolean; isAdminUnlocked: boolean; onRequestAdminUnlock: () => void;
  onShowToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  onOpenFicha: (id?: string, mode?: 'open' | 'duplicate' | 'new') => void;
}
const preferenceKey = (userId: string) => `alpha-flux-columns-${userId}`;
const input = 'w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#23282D] text-sm text-slate-800 dark:text-slate-100';
function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  return <dialog ref={ref} className="alpha-flux-module alpha-dialog" aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}><header className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700 p-4"><h2 className="font-bold">{title}</h2><button type="button" onClick={onClose} aria-label="Fechar" className="p-2 rounded-full soft-ui-btn"><X size={18} /></button></header><div className="p-4 space-y-4">{children}</div></dialog>;
}
async function jsonRequest(path: string, options?: RequestInit) {
  const response = await fetch(path, { cache: 'no-store', ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Não foi possível concluir esta ação.');
  return data;
}
function normalized(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
export default function AlphaFluxView({ isActive, isAdminUnlocked, onRequestAdminUnlock, onShowToast, onOpenFicha }: Props) {
  const [config, setConfig] = useState<AlphaConfig>(defaultAlphaConfig);
  const [configStamp, setConfigStamp] = useState<string | null>(null);
  const [items, setItems] = useState<AlphaCard[]>([]);
  const [loaded, setLoaded] = useState(false); const [error, setError] = useState('');
  const [busy, setBusy] = useState(false); const writing = useRef(false);
  const requestRevision = useRef(0); const configRef = useRef({ config, stamp: configStamp });
  configRef.current = { config, stamp: configStamp };
  const [query, setQuery] = useState(''); const [collection, setCollection] = useState('');
  const [staffFilter, setStaffFilter] = useState(''); const [group, setGroup] = useState(''); const [favorites, setFavorites] = useState(false);
  const [actorId, setActorId] = useState('henrique_nascimento');
  const [preferences, setPreferences] = useState<UserColumnPreferences>({ userId: actorId, hiddenColumnIds: [] });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<'actions' | 'comments' | 'history' | 'issues' | 'staff' | 'preferences' | null>(null);
  const [detail, setDetail] = useState<Workflow | null>(null);
  const detailRevision = useRef(0);
  const [columnModal, setColumnModal] = useState<{ mode: ColumnModalMode; sector?: SectorConfig } | null>(null);
  const [avatarName, setAvatarName] = useState('');
  const [pdf, setPdf] = useState<string | null>(null);
  const [staffForm, setStaffForm] = useState({ id: '', name: '', role: '', sectorGroup: '' });
  const [reportMovements, setReportMovements] = useState<MovementRecord[] | null>(null);
  const selected = items.find(item => item.id === selectedId) || null;
  const actor = config.users.find(user => user.id === actorId) || config.users[0];
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const revision = ++requestRevision.current;
    try {
      const data = await jsonRequest('/api/alpha-flux', { signal });
      if (revision !== requestRevision.current || signal?.aborted) return;
      setItems(data.entries); setConfig(data.config); setConfigStamp(data.configUpdatedAt); setError(''); setLoaded(true);
    } catch (err) {
      if (signal?.aborted || revision !== requestRevision.current) return;
      setError(err instanceof Error ? err.message : 'Quadro indisponível.'); setLoaded(true);
    }
  }, []);
  useEffect(() => {
    if (!isActive) return;
    const controller = new AbortController(); void refresh(controller.signal);
    const timer = setInterval(() => { if (!writing.current && document.visibilityState === 'visible') void refresh(controller.signal); }, 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [isActive, refresh]);
  useEffect(() => {
    try { const saved = localStorage.getItem('alpha-flux-actor'); if (saved) setActorId(saved); } catch {}
  }, []);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(preferenceKey(actor.id)) || 'null');
      setPreferences(data && Array.isArray(data.hiddenColumnIds) ? { userId: actor.id, hiddenColumnIds: data.hiddenColumnIds.filter((id: unknown) => typeof id === 'string'), columnOrder: Array.isArray(data.columnOrder) ? data.columnOrder : undefined } : { userId: actor.id, hiddenColumnIds: [] });
    } catch { setPreferences({ userId: actor.id, hiddenColumnIds: [] }); }
  }, [actor.id]);
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf); }, [pdf]);
  const guard = () => {
    if (isAdminUnlocked) return true;
    // Close the native modal before opening the existing password overlay.
    setModal(null); onRequestAdminUnlock(); return false;
  };
  const fail = (err: unknown) => onShowToast(err instanceof Error ? err.message : 'Não foi possível salvar.', 'error');
  const action = async (item: ReferenceItem, value: Record<string, unknown>) => {
    if (!guard() || writing.current) return false;
    writing.current = true; setBusy(true); ++requestRevision.current;
    const opening = detailRevision.current;
    try {
      const card = items.find(candidate => candidate.id === item.id);
      if (!card) throw new Error('Esta ficha não está mais no quadro. Atualize a página.');
      const data = await jsonRequest('/api/alpha-flux', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: item.id, actorId: actor.id, expectedUpdatedAt: card.stateUpdatedAt, action: value }) });
      if (item.id === selectedId && opening === detailRevision.current) setDetail(data.state);
      await refresh(); return true;
    } catch (err) { fail(err); await refresh(); return false; }
    finally { writing.current = false; setBusy(false); }
  };
  const saveConfig = async (next: AlphaConfig) => {
    if (!guard() || writing.current) return false;
    writing.current = true; setBusy(true); ++requestRevision.current;
    try {
      const data = await jsonRequest('/api/alpha-flux', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'config', config: next, expectedUpdatedAt: configRef.current.stamp }) });
      setConfig(data.config); setConfigStamp(data.updatedAt); onShowToast('Configuração salva no site.', 'success'); return true;
    } catch (err) { fail(err); await refresh(); return false; }
    finally { writing.current = false; setBusy(false); }
  };
  const open = async (item: ReferenceItem, target: 'actions' | 'comments' | 'history' | 'issues') => {
    const opening = ++detailRevision.current;
    setSelectedId(item.id); setDetail(null); setModal(null);
    if (target === 'actions') { setModal(target); return; }
    try { const data = await jsonRequest(`/api/alpha-flux?id=${encodeURIComponent(item.id)}`); if (opening === detailRevision.current) { setDetail(data.state); setModal(target); } }
    catch (err) { if (opening === detailRevision.current) fail(err); }
  };
  const move = (item: ReferenceItem, sectorId: string, beforeCardId?: string) => {
    const rank = rankBeforeCard(items, item.id, sectorId, beforeCardId);
    void action(item, { type: 'move', sectorId, rank });
  };
  const next = (item: ReferenceItem) => {
    const index = config.sectors.findIndex(sector => sector.id === item.currentSector);
    if (index < config.sectors.length - 1) move(item, config.sectors[index + 1].id);
    else onShowToast('Esta é a última etapa do fluxo.', 'info');
  };
  const openFicha = async (item: ReferenceItem, mode: 'view' | 'download' | 'print' = 'view') => {
    setModal(null);
    if (mode === 'view') { onOpenFicha(item.id); return; }
    if (writing.current) return; writing.current = true; setBusy(true);
    try {
      const data = await jsonRequest(`/api/fluxo-fichas?id=${encodeURIComponent(item.id)}`);
      const { createFluxoPdf } = await import('../../utils/fluxoFichaPdf');
      const blob = await createFluxoPdf(parseFluxoFicha(data.entry.project)); const url = URL.createObjectURL(blob);
      if (mode === 'print') setPdf(url);
      else { const a = document.createElement('a'); a.href = url; a.download = `fluxo-ficha-${item.ref.replace(/[^a-z0-9._-]/gi, '-')}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
    } catch (err) { fail(err); } finally { writing.current = false; setBusy(false); }
  };
  const openReport = async () => {
    if (writing.current) return; writing.current = true; setBusy(true);
    try {
      const movements: MovementRecord[] = []; let cursor: string | null = null; let before = '';
      do {
        const params = new URLSearchParams({ report: '1' }); if (cursor) params.set('cursor', cursor); if (before) params.set('before', before);
        const data = await jsonRequest(`/api/alpha-flux?${params}`); movements.push(...data.movements); cursor = data.nextCursor; before = data.before;
        if (movements.length > 50000) throw new Error('O histórico é muito grande para este relatório. Exporte os históricos individuais.');
      } while (cursor);
      setReportMovements(movements);
    } catch (err) { fail(err); } finally { writing.current = false; setBusy(false); }
  };
  const filtered = useMemo(() => items.filter(item =>
    (!collection || item.colecao === collection) && (!favorites || item.favorito) &&
    (!staffFilter || [item.estilista, item.desenhista, item.modelista, item.pilotista].some(name => sameStaffName(name || '', staffFilter))) &&
    (!query || normalized([item.ref, item.descComercial, item.coordenado, item.mapa, item.estilista, item.desenhista].join(' ')).includes(normalized(query)))
  ), [items, query, collection, favorites, staffFilter]);
  const sectors = useMemo(() => {
    const hidden = new Set(preferences.hiddenColumnIds);
    const order = preferences.columnOrder || config.sectors.map(sector => sector.id);
    return config.sectors.filter(sector => !hidden.has(sector.id) && (!group || sector.group === group)).sort((a, b) => {
      const ai = order.indexOf(a.id); const bi = order.indexOf(b.id);
      return (ai < 0 ? 1000 + a.order : ai) - (bi < 0 ? 1000 + b.order : bi);
    });
  }, [config.sectors, preferences, group]);
  const savePreferences = (value: UserColumnPreferences) => {
    setPreferences(value); try { localStorage.setItem(preferenceKey(actor.id), JSON.stringify(value)); } catch { onShowToast('Preferências aplicadas nesta sessão.', 'info'); }
  };
  const reorder = (sourceId: string, targetId: string) => {
    const list = [...config.sectors]; const source = list.findIndex(sector => sector.id === sourceId); const target = list.findIndex(sector => sector.id === targetId);
    if (source < 0 || target < 0 || source === target) return;
    list.splice(target, 0, list.splice(source, 1)[0]);
    void saveConfig({ ...config, sectors: list.map((sector, i) => ({ ...sector, order: i + 1 })) }).then(saved => { if (saved) savePreferences({ ...preferences, columnOrder: undefined }); });
  };
  if (!isActive) return null;
  return <StaffContext.Provider value={config.users}><section className="alpha-flux-module h-full min-h-0 flex flex-col bg-[#EEF2F6] dark:bg-[#121518] text-slate-900 dark:text-slate-100" aria-label="Alpha Flux Kanban" aria-busy={busy}>
    <header className="shrink-0 px-4 py-3 border-b border-slate-200/70 dark:border-[#2D3339] liquid-glass-header flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 mr-auto"><img src="/assets/logo.svg" alt="Alphabeto" className="h-7 w-7 object-contain" /><div><h1 className="text-sm font-extrabold tracking-tight">ALPHA FLUX</h1><p className="text-[10px] text-slate-500 dark:text-slate-400">Fluxo de referências • {items.length} fichas</p></div></div>
      <label className="flex items-center gap-2 soft-ui-inset rounded-full px-3 h-9 flex-1 min-w-40 max-w-sm"><Search size={14} className="text-slate-400" /><input aria-label="Buscar referências" placeholder="Buscar referência, coordenado, estilista…" value={query} onChange={e => setQuery(e.target.value)} className="w-full bg-transparent text-xs outline-none" /></label>
      <select aria-label="Funcionário responsável pela movimentação" className="soft-ui-btn rounded-full px-3 h-9 text-xs max-w-44" value={actor.id} onChange={e => { setActorId(e.target.value); try { localStorage.setItem('alpha-flux-actor', e.target.value); } catch {} }}>{config.users.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select>
      <button type="button" className="soft-ui-btn p-2 rounded-full" title="Funcionários" aria-label="Funcionários" onClick={() => setModal('staff')}><Users size={17} /></button>
      <button type="button" className="soft-ui-btn p-2 rounded-full" title="Atualizar quadro" aria-label="Atualizar quadro" disabled={busy} onClick={() => void refresh()}><RefreshCw size={17} /></button>
      <button type="button" className="soft-ui-btn-primary rounded-full px-3 py-2 flex items-center gap-1 text-xs font-bold" onClick={() => onOpenFicha(undefined, 'new')}><Plus size={15} />Nova referência</button>
    </header>
    <div className="px-4 py-2 flex flex-wrap items-center gap-2 shrink-0 text-xs border-b border-slate-200/60 dark:border-[#2D3339]">
      <select aria-label="Filtrar grupo de setores" className="soft-ui-btn rounded-full px-3 py-1.5 max-w-56" value={group} onChange={e => setGroup(e.target.value)}><option value="">Todos os setores</option>{[...new Set(config.sectors.map(sector => sector.group).filter(Boolean))].map(value => <option key={value} value={value}>{value}</option>)}</select>
      <select aria-label="Filtrar funcionário" className="soft-ui-btn rounded-full px-3 py-1.5 max-w-44" value={staffFilter} onChange={e => setStaffFilter(e.target.value)}><option value="">Todos os funcionários</option>{config.users.map(user => <option key={user.id} value={user.name}>{user.name}</option>)}</select>
      <button type="button" aria-pressed={favorites} onClick={() => setFavorites(!favorites)} className={`soft-ui-btn rounded-full px-3 py-1.5 flex items-center gap-1 ${favorites ? 'text-orange-600' : ''}`}><Star size={13} fill={favorites ? 'currentColor' : 'none'} />Favoritos</button>
      <button type="button" onClick={() => setModal('preferences')} className="soft-ui-btn rounded-full p-2" aria-label="Personalizar minhas colunas"><SlidersHorizontal size={14} /></button>
      <span className="text-slate-500 ml-auto">{filtered.length} referências encontradas</span>
      {busy && <span role="status" className="text-orange-600">Salvando…</span>}
    </div>
    {error && <div role="alert" className="m-3 p-3 rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300 text-sm">{error} <button className="underline ml-2" onClick={() => void refresh()}>Tentar novamente</button></div>}
    {!loaded && <div className="p-6 text-sm text-slate-500" role="status">Carregando referências…</div>}
    {!!query && filtered.some(item => preferences.hiddenColumnIds.includes(item.currentSector)) && <div className="mx-4 py-2 text-xs text-amber-700 dark:text-amber-300">Há referências encontradas em colunas ocultas. <button className="underline font-bold" onClick={() => savePreferences({ ...preferences, hiddenColumnIds: [] })}>Mostrar todas as colunas</button></div>}
    <div className="flex-1 min-h-0">
      <KanbanBoard sectors={sectors} allGlobalSectors={config.sectors} items={filtered} selectedItemId={selectedId} onSelectItem={item => setSelectedId(item.id)} onOpenActions={item => void open(item, 'actions')}
        onOpenFicha={openFicha} onEditFicha={item => onOpenFicha(item.id)} onOpenFichaCompleta={openFicha}
        onOpenComentarios={item => void open(item, 'comments')} onOpenHistorico={item => void open(item, 'history')} onOpenContratempo={item => void open(item, 'issues')}
        onOpenAvatarCustomizer={name => { if (guard()) setAvatarName(name); }} onToggleFavorite={item => void action(item, { type: 'favorite', value: !item.favorito })}
        onNextFluxo={next} onMoveSector={move} onNewReference={() => onOpenFicha(undefined, 'new')}
        onDropCard={(id, sectorId, _, beforeCardId) => { const item = items.find(card => card.id === id); if (item) move(item, sectorId, beforeCardId); }}
        onOpenNewColumnModal={() => { if (guard()) setColumnModal({ mode: 'create' }); }} onOpenEditColumnModal={sector => { if (guard()) setColumnModal({ mode: 'edit', sector }); }} onOpenDeleteColumnModal={sector => { if (guard()) setColumnModal({ mode: 'delete', sector }); }}
        onMoveColumn={(id, direction) => { const index = config.sectors.findIndex(sector => sector.id === id); const target = config.sectors[index + (direction === 'left' ? -1 : 1)]; if (target) reorder(id, target.id); }} onReorderColumns={reorder}
        onOpenRelatorios={() => void openReport()} onOpenPersonalizarColunas={() => setModal('preferences')} hiddenColumnsCount={preferences.hiddenColumnIds.length} selectedColecaoFilter={collection} onSelectColecaoFilter={setCollection} totalItemsCount={items.length} />
    </div>
    <div className="alpha-flux-portal" />
    {reportMovements && <ColecaoPlanejadoRealizadoModal isOpen onClose={() => setReportMovements(null)} items={items} sectors={config.sectors} movements={reportMovements} />}
    {modal === 'actions' && selected && <Dialog title={`Referência ${selected.ref}`} onClose={() => setModal(null)}>
      <div className="flex gap-4 items-start">{selected.imageUrl && <img src={selected.imageUrl} alt={selected.ref} className="w-24 h-32 object-contain rounded-xl bg-white border border-slate-200" />}<div className="space-y-1 text-sm"><p className="font-bold">{selected.descComercial || 'Ficha de referência'}</p><p>{selected.coordenado}</p><p className="text-slate-500">{selected.mapa} • {selected.colecao}</p><p className="text-xs text-slate-500">{selected.estilista} • {selected.desenhista} • {selected.tamanho}</p><p className="text-xs font-semibold text-orange-600">{selected.currentEtapa}</p></div></div>
      <div className="grid grid-cols-2 gap-2"><button className="soft-ui-btn-primary p-3 rounded-xl text-xs font-bold flex items-center gap-2" onClick={() => void openFicha(selected)}><FileText size={16} />Abrir ficha completa</button><button className="soft-ui-btn p-3 rounded-xl text-xs font-bold flex items-center gap-2" disabled={busy} onClick={() => void openFicha(selected, 'download')}><Download size={16} />Baixar PDF</button></div>
      <label className="block text-xs space-y-1"><span>Mover para setor</span><select className={input} value={selected.currentSector} disabled={busy} onChange={e => move(selected, e.target.value)}>{config.sectors.map(sector => <option key={sector.id} value={sector.id}>{sector.group} / {sector.name}</option>)}</select></label>
      <label className="block text-xs space-y-1"><span>Status da referência</span><select className={input} value={selected.currentStatus} disabled={busy} onChange={e => void action(selected, { type: 'status', value: e.target.value })}>{['AGUARDANDO', 'EM PROCESSO', 'MOVIMENTACAO', 'PARADO', 'APROVADO'].map(status => <option key={status}>{status}</option>)}</select></label>
      <div className="flex flex-wrap gap-2"><button className="soft-ui-btn rounded-full p-2 text-xs flex gap-1" onClick={() => next(selected)}><ArrowRight size={14} />Próximo fluxo</button><button className="soft-ui-btn rounded-full p-2 text-xs flex gap-1" onClick={() => void open(selected, 'comments')}><MessageSquare size={14} />Comentários</button><button className="soft-ui-btn rounded-full p-2 text-xs flex gap-1" onClick={() => void open(selected, 'history')}><History size={14} />Histórico</button><button className="soft-ui-btn rounded-full p-2 text-xs flex gap-1" onClick={() => void open(selected, 'issues')}><AlertTriangle size={14} />Contratempos</button></div>
      <button className="text-xs underline text-slate-500" onClick={() => { setModal(null); onOpenFicha(selected.id, 'duplicate'); }}>Usar esta ficha para criar outra referência</button>
    </Dialog>}
    {modal === 'comments' && selected && detail && <CommentsModal key={selected.id} item={selected} isOpen onClose={() => setModal(null)} comments={detail.comments} users={config.users} currentUser={actor} onAddComment={comment => action(selected, { type: 'comment', title: comment.titulo, text: comment.anotacao })} />}
    {modal === 'history' && selected && detail && <HistoryModal key={selected.id} item={selected} isOpen onClose={() => setModal(null)} movements={detail.movements} />}
    {modal === 'issues' && selected && detail && <ContratempoModal key={selected.id} item={{ ...selected, contratempos: detail.contratempos }} isOpen onClose={() => setModal(null)} currentUser={actor} onAddContratempo={(_, issue) => action(selected, { type: 'issue', reason: issue.motivo, notes: issue.observacoes })} onResolveContratempo={(_, id) => void action(selected, { type: 'resolve', issueId: id })} />}
    {modal === 'preferences' && <PersonalizarColunasModal isOpen onClose={() => setModal(null)} sectors={config.sectors} currentUser={actor} currentPreferences={preferences} onSavePreferences={savePreferences} itemsCountBySector={Object.fromEntries(config.sectors.map(sector => [sector.id, items.filter(item => item.currentSector === sector.id).length]))} />}
    {columnModal && <ColumnModal isOpen mode={columnModal.mode} sectorToEdit={columnModal.sector} allSectors={config.sectors} cardCountInSector={items.filter(item => item.currentSector === columnModal.sector?.id).length} onClose={() => setColumnModal(null)}
      onCreateColumn={data => saveConfig({ ...config, sectors: [...config.sectors, { ...data, id: `sector_${crypto.randomUUID().slice(0, 8)}`, order: config.sectors.length + 1, badgeBg: '', group: 'Outros setores' }] })}
      onEditColumn={(id, data) => saveConfig({ ...config, sectors: config.sectors.map(sector => sector.id === id ? { ...sector, ...data } : sector) })}
      onDeleteColumn={id => saveConfig({ ...config, sectors: config.sectors.filter(sector => sector.id !== id) })} />}
    {avatarName && <AvatarCustomizerModal isOpen stylistName={avatarName} onClose={() => setAvatarName('')} onSaveAvatar={(name, value) => {
      const found = config.users.find(user => sameStaffName(user.name, name));
      if (!found) { onShowToast('Cadastre este funcionário para personalizar o avatar.', 'info'); return Promise.resolve(false); }
      return saveConfig({ ...config, users: config.users.map(user => user.id === found.id ? { ...user, avatarConfig: { bgColor: value.bgColor, textColor: '#FFFFFF', icon: value.icon } } : user) });
    }} />}
    {modal === 'staff' && <Dialog title="Funcionários e setores" onClose={() => setModal(null)}>
      <div className="max-h-64 overflow-y-auto space-y-1">{config.users.map(user => <button key={user.id} className="w-full flex gap-3 items-center p-2 text-left rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setStaffForm({ id: user.id, name: user.name, role: user.role, sectorGroup: user.sectorGroup })}><span className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0" style={{ background: user.avatarConfig?.bgColor || '#E87716' }}>{user.name.slice(0, 2).toUpperCase()}</span><span className="text-sm"><strong>{user.name}</strong><small className="block text-slate-500">{user.role} • {user.sectorGroup}</small></span></button>)}</div>
      <form className="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-3" onSubmit={async e => { e.preventDefault(); if (!guard()) return; const member = { ...staffForm, id: staffForm.id || `user_${crypto.randomUUID().slice(0, 8)}` }; const users = staffForm.id ? config.users.map(user => user.id === staffForm.id ? { ...user, ...member } : user) : [...config.users, member]; if (await saveConfig({ ...config, users })) setStaffForm({ id: '', name: '', role: '', sectorGroup: '' }); }}>
        <h3 className="text-sm font-bold">{staffForm.id ? 'Editar funcionário' : 'Adicionar funcionário'}</h3>
        <input className={input} aria-label="Nome do funcionário" placeholder="Nome" required maxLength={100} value={staffForm.name} onChange={e => setStaffForm({ ...staffForm, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-2"><input className={input} aria-label="Função" placeholder="Função" required maxLength={100} value={staffForm.role} onChange={e => setStaffForm({ ...staffForm, role: e.target.value })} /><input className={input} aria-label="Setor do funcionário" placeholder="Setor" maxLength={100} value={staffForm.sectorGroup} onChange={e => setStaffForm({ ...staffForm, sectorGroup: e.target.value })} /></div>
        <div className="flex gap-2"><button type="submit" disabled={busy} className="soft-ui-btn-primary rounded-xl px-4 py-2 text-sm font-bold">Salvar funcionário</button>{staffForm.id && <button type="button" className="soft-ui-btn rounded-xl px-3 py-2 text-sm" onClick={() => setStaffForm({ id: '', name: '', role: '', sectorGroup: '' })}>Novo</button>}</div>
      </form>
    </Dialog>}
    {pdf && <Dialog title="Imprimir ficha completa" onClose={() => setPdf(null)}><iframe src={pdf} title="PDF da ficha completa" className="w-full h-[65vh] bg-white" /><a href={pdf} download="ficha-completa.pdf" className="mt-3 inline-flex rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white">Baixar PDF</a><p className="mt-2 text-xs text-slate-500">No celular, baixe o PDF para abrir ou compartilhar. No computador, você também pode usar a impressão do visualizador.</p></Dialog>}
  </section></StaffContext.Provider>;
}
