import { SECTORS, USERS } from './data/initialData';
import { resolveCoordenadoColor } from './utils/coordenadoUtils';
import type { CommentRecord, Contratempo, MovementRecord, ReferenceItem, SectorConfig, UserProfile } from './types';
import type { FluxoFields, FluxoFicha } from '../utils/fluxoFicha';

export interface AlphaConfig { sectors: SectorConfig[]; users: UserProfile[]; }
export interface Workflow {
  sectorId: string; status: ReferenceItem['currentStatus']; favorite: boolean;
  rank: number; enteredAt: string; createdAt: string;
  comments: CommentRecord[]; movements: MovementRecord[]; contratempos: Contratempo[];
}
export type AlphaCard = ReferenceItem & { stateUpdatedAt: string | null; sourceUpdatedAt: string; rank: number };
export function sameStaffName(a: string, b: string): boolean {
  const key = (value: string) => { const name = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(); return name === 'carol' ? 'carolina' : name; };
  const left = key(a); const right = key(b);
  return Boolean(left && right && (left === right || left.startsWith(right + ' ') || right.startsWith(left + ' ')));
}
export interface CardSource { id: string; fields: FluxoFields; drawings?: FluxoFicha['drawings']; updatedAt: string; }
export function defaultAlphaConfig(): AlphaConfig { return structuredClone({ sectors: SECTORS, users: USERS }); }
export function createWorkflow(config: AlphaConfig, stamp: string): Workflow {
  return { sectorId: 'pre_ficha', status: 'AGUARDANDO', favorite: false, rank: Date.parse(stamp), enteredAt: stamp, createdAt: stamp, comments: [], movements: [], contratempos: [] };
}
const statuses: ReferenceItem['currentStatus'][] = ['MOVIMENTACAO', 'PARADO', 'EM PROCESSO', 'AGUARDANDO', 'APROVADO'];
function text(value: unknown, max: number, required = false): string {
  if (typeof value !== 'string' || value.length > max || required && !value.trim()) throw new Error('Preencha os dados corretamente.');
  return value.trim();
}
const validId = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9_-]{1,80}$/i.test(value);
const validColor = (value: unknown): value is string => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);
export function parseAlphaConfig(value: unknown): AlphaConfig {
  const c = value as AlphaConfig;
  if (!c || !Array.isArray(c.sectors) || !c.sectors.length || c.sectors.length > 150 || !Array.isArray(c.users) || !c.users.length || c.users.length > 200) throw new Error('Configuração inválida.');
  const sectors = c.sectors.map((s, i) => {
    if (!validId(s.id) || !validColor(s.color)) throw new Error('Setor inválido.');
    return { id: s.id, name: text(s.name, 100, true), order: i + 1, color: s.color, description: text(s.description || '', 400), group: text(s.group || '', 100), badgeBg: text(s.badgeBg || '', 150) };
  });
  const users = c.users.map(u => {
    if (!validId(u.id)) throw new Error('Funcionário inválido.');
    const user: UserProfile = { id: u.id, name: text(u.name, 100, true), role: text(u.role, 100, true), sectorGroup: text(u.sectorGroup || '', 100) };
    if (u.avatarConfig) {
      if (!validColor(u.avatarConfig.bgColor) || !validColor(u.avatarConfig.textColor)) throw new Error('Cor do avatar inválida.');
      user.avatarConfig = { bgColor: u.avatarConfig.bgColor, textColor: u.avatarConfig.textColor, icon: text(u.avatarConfig.icon, 30) };
    }
    return user;
  });
  if (new Set(sectors.map(s => s.id)).size !== sectors.length || new Set(users.map(u => u.id)).size !== users.length) throw new Error('Há setores ou funcionários duplicados.');
  if (!sectors.some(s => s.id === 'pre_ficha')) throw new Error('A coluna Pré ficha recebe as novas referências e precisa permanecer no quadro.');
  return { sectors, users };
}
export function applyWorkflowAction(previous: Workflow, action: Record<string, unknown>, config: AlphaConfig, actor: UserProfile, id: string, ref: string, now: string): Workflow {
  const state = structuredClone(previous);
  if (action.type === 'move') {
    const sector = config.sectors.find(s => s.id === action.sectorId);
    if (!sector) throw new Error('Setor de destino inválido.');
    if (typeof action.rank !== 'number' || !Number.isFinite(action.rank) || Math.abs(action.rank) > 1e16) throw new Error('Posição inválida.');
    if (state.sectorId !== sector.id) {
      const origin = config.sectors.find(s => s.id === state.sectorId);
      const hours = Math.max(0, Math.round((Date.parse(now) - Date.parse(state.enteredAt)) / 3600000));
      state.movements.push({ id: crypto.randomUUID(), referenceId: id, dtEntrada: state.enteredAt, dtSaida: now, tempoParado: `${hours}h`, apuracao: `${hours}h`, status: state.status, usuario: actor.name, etapa: `${origin?.group || 'Fluxo'} / ${origin?.name || state.sectorId}`, subetapa: sector.name, mensagem: `Movido para ${sector.name}`, partes: 'Ficha completa', fase: state.sectorId, estorno: false });
      state.enteredAt = now; state.status = 'MOVIMENTACAO';
    }
    state.sectorId = sector.id; state.rank = action.rank;
  } else if (action.type === 'favorite') {
    if (typeof action.value !== 'boolean') throw new Error('Favorito inválido.');
    state.favorite = action.value;
  } else if (action.type === 'status') {
    if (!statuses.includes(action.value as ReferenceItem['currentStatus'])) throw new Error('Status inválido.');
    state.status = action.value as ReferenceItem['currentStatus'];
  } else if (action.type === 'comment') {
    if (state.comments.length >= 200) throw new Error('Limite de 200 comentários por referência. Exporte o histórico antes de continuar.');
    state.comments.push({ id: crypto.randomUUID(), referenceId: id, refCode: ref, usuario: actor.name, data: now, titulo: text(action.title || 'Anotação de Fluxo', 150), anotacao: text(action.text, 4000, true) });
  } else if (action.type === 'issue') {
    if (state.contratempos.length >= 100) throw new Error('Limite de ocorrências atingido.');
    state.contratempos.push({ id: crypto.randomUUID(), motivo: text(action.reason, 400, true), usuario: actor.name, data: now, resolvido: false, observacoes: text(action.notes || '', 2000) });
  } else if (action.type === 'resolve') {
    const issue = state.contratempos.find(c => c.id === action.issueId);
    if (!issue) throw new Error('Ocorrência não encontrada.');
    issue.resolvido = true;
  } else throw new Error('Ação inválida.');
  if (state.movements.length > 1000) throw new Error('Limite de movimentações atingido. Exporte o histórico.');
  return state;
}
const money = (value: string) => Number(String(value || '').replace(/[^\d,.-]/g, '').replace(',', '.')) || 0;
export function rankBeforeCard(items: Pick<AlphaCard, 'id' | 'currentSector' | 'rank'>[], itemId: string, sectorId: string, beforeCardId?: string): number {
  const destination = items.filter(card => card.currentSector === sectorId && card.id !== itemId).sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
  const anchor = beforeCardId ? destination.findIndex(card => card.id === beforeCardId) : -1;
  const index = anchor < 0 ? destination.length : anchor;
  const before = destination[index - 1]?.rank; const after = destination[index]?.rank;
  return before != null && after != null ? (before + after) / 2 : after != null ? after - 1024 : before != null ? before + 1024 : Date.now();
}
export function toAlphaCard(source: CardSource, state: Workflow, config: AlphaConfig): ReferenceItem {
  const f = source.fields; const sector = config.sectors.find(s => s.id === state.sectorId) || config.sectors[0];
  return {
    id: source.id, ref: f.reference, item: f.reference.includes('-') ? f.reference.split('-')[0] : '',
    mapa: f.map, coordenado: f.coordinate, coordenadoColor: resolveCoordenadoColor(f.coordinate),
    colecao: f.collection, equipe: '', descComercial: f.description, grade: Number(f.grade) || 0,
    precoSugerido: money(f.suggestedPrice), preCusto: money(f.preCostPrice), precoFinal: money(f.finalPrice),
    secao: f.section, estilista: f.stylist, categoria: f.category, tema: f.theme,
    coresFundo1: f.backgroundColor1, coresFundo2: f.backgroundColor2, tamanho: f.sizes,
    tecido: f.fabric, descModelo: f.construction, descAviamento: [], desenhoSilkeAplicacao: f.artwork,
    desenhista: f.designer, modelista: f.patternMaker, pilotista: f.pilotMaker,
    referenciaSecundaria: f.relatedReference, currentSector: sector.id,
    currentEtapa: `${sector.group || 'Fluxo'} / ${sector.name}`, currentStatus: state.status,
    tempoParado: '', apuracao: '', dataEntradaEtapa: state.enteredAt,
    imageUrl: source.drawings?.front || source.drawings?.back || '',
    flatLayFront: source.drawings?.front || undefined, flatLayBack: source.drawings?.back || undefined,
    favorito: state.favorite, isNew: Date.now() - Date.parse(state.createdAt) < 86400000,
    cor1Itens: [], cor2Itens: [], cor3Itens: [], qtdeItens: [], contratempos: state.contratempos,
    alerta: state.contratempos.some(c => !c.resolvido) ? 'Contratempo em aberto' : undefined,
    linkFicha: `/#fluxo-ficha?ref=${encodeURIComponent(source.id)}`,
  };
}
