import type { FichaState } from '../types';

export interface FichaReferenceGroup {
  id: string;
  code: string;
  fichas: FichaState[];
}

export interface ReferenceDraft extends FichaReferenceGroup {
  selectedFichaId: string;
}

export interface FichaWorkspace {
  entries: FichaState[];
  drafts: Record<string, ReferenceDraft>;
  editReferenceId: string | null;
  createReferenceId: string | null;
}

export function normalizeReferenceCode(code: string | undefined): string {
  return (code || '').trim().toLocaleUpperCase('pt-BR');
}

// Legacy records keep a deterministic identity until the group is next saved.
// libraryId identifies a sheet in the existing API, never a reference.
export function getFichaReferenceId(ficha: Pick<FichaState, 'id' | 'code' | 'referenceId'>): string {
  return ficha.referenceId || (normalizeReferenceCode(ficha.code)
    ? `legacy-reference:${normalizeReferenceCode(ficha.code)}`
    : `legacy-sheet:${ficha.id}`);
}

function compareFichas(a: FichaState, b: FichaState): number {
  const order = (Number.isFinite(a.displayOrder) ? a.displayOrder! : 0)
    - (Number.isFinite(b.displayOrder) ? b.displayOrder! : 0);
  if (order) return order;
  const created = (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0);
  return created || a.id.localeCompare(b.id, 'en');
}

export function groupFichasByReference(fichas: readonly FichaState[]): FichaReferenceGroup[] {
  const groups = new Map<string, FichaReferenceGroup>();
  for (const ficha of fichas) {
    const id = getFichaReferenceId(ficha);
    const group = groups.get(id) || { id, code: ficha.code.trim(), fichas: [] };
    group.fichas.push(ficha);
    groups.set(id, group);
  }
  return [...groups.values()].map(group => {
    const ordered = group.fichas.sort(compareFichas);
    return { ...group, code: ordered[0].code.trim(), fichas: ordered };
  });
}

function copyFicha(source: FichaState, referenceId: string, id: string, createdAt: string, order: number): FichaState {
  const copy = structuredClone(source);
  delete copy.libraryId;
  delete copy.updatedAt;
  return { ...copy, id, referenceId, createdAt, displayOrder: order };
}

// getRandomValues also works in local HTTP previews, where randomUUID is absent.
function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function createFichaId(): string {
  return `ficha-${randomId()}`;
}

export function createReferenceDraft(source?: readonly FichaState[], code = ''): ReferenceDraft {
  const id = `reference-${randomId()}`;
  const now = new Date().toISOString();
  const blank: FichaState = {
    id: '', code: '', type: 'silk', process: 'SILK', placement: 'FRENTE LOCALIZADA',
    combination: 'Fundo 1/Combinação 1', background: '', price: '', fabric: '',
    designer: '', patternMaker: '', jobLine: '', grade: '2-4-6-8-10-12',
    machine: 'Silemar', point: 'Redondo', angle: '67,5°', lines: '19,5',
    production: 'Padrão', imageData: null, closeupImageData: null, sublimationGallery: [], colors: [],
  };
  const fichas = (source?.length ? source : [blank]).map((ficha, index) => ({
    ...copyFicha(ficha, id, createFichaId(), now, index), code,
  }));
  return { id, code, fichas, selectedFichaId: fichas[0].id };
}

export const initialFichaWorkspace: FichaWorkspace = {
  entries: [], drafts: {}, editReferenceId: null, createReferenceId: null,
};

type Action =
  | { type: 'loaded'; entries: FichaState[] }
  | { type: 'opened'; ficha: FichaState }
  | { type: 'started'; draft: ReferenceDraft }
  | { type: 'staged'; draft: ReferenceDraft }
  | { type: 'selected'; referenceId: string; fichaId: string }
  | { type: 'updated'; referenceId: string; ficha: FichaState }
  | { type: 'added'; referenceId: string; source: 'first' | 'selected'; id: string; createdAt: string }
  | { type: 'saved'; sent: ReferenceDraft; entries: FichaState[] }
  | { type: 'save-failed'; sent: ReferenceDraft; previous?: ReferenceDraft }
  | { type: 'created'; referenceId: string; focus?: boolean }
  | { type: 'reordered'; ids: string[] }
  | { type: 'deleted'; ids: string[] };

function replaceDraft(state: FichaWorkspace, draft: ReferenceDraft): FichaWorkspace {
  return { ...state, drafts: { ...state.drafts, [draft.id]: draft } };
}

export function fichaWorkspaceReducer(state: FichaWorkspace, action: Action): FichaWorkspace {
  switch (action.type) {
    case 'loaded': {
      const entries = action.entries.map(f => ({ ...f, referenceId: getFichaReferenceId(f) }));
      const drafts: FichaWorkspace['drafts'] = {};
      for (const draft of Object.values(state.drafts)) {
        const previous = state.entries.filter(f => getFichaReferenceId(f) === draft.id);
        const incoming = entries.filter(f => getFichaReferenceId(f) === draft.id);
        const fichas: FichaState[] = [];
        for (const local of draft.fichas) {
          const baseline = previous.find(f => f.id === local.id);
          const remote = incoming.find(f => f.id === local.id);
          if (!baseline) {
            fichas.push(local);
            continue;
          }
          const changes = Object.fromEntries(Object.entries(local).filter(([key, value]) =>
            JSON.stringify(value) !== JSON.stringify(baseline[key as keyof FichaState])));
          if (remote) fichas.push({ ...remote, ...changes } as FichaState);
          // Keep a locally edited deleted sheet visible; the API rejects restoring
          // a deleted row, so the user can remove that sheet without losing edits silently.
          else if (Object.keys(changes).length) fichas.push(local);
        }
        fichas.push(...incoming.filter(f => !draft.fichas.some(local => local.id === f.id)));
        if (!fichas.length) continue;
        fichas.sort(compareFichas);
        const previousCode = previous[0]?.code;
        const code = previousCode !== undefined && draft.code !== previousCode ? draft.code : fichas[0].code;
        drafts[draft.id] = { ...draft, code, fichas: fichas.map(f => ({ ...f, code })),
          selectedFichaId: fichas.some(f => f.id === draft.selectedFichaId) ? draft.selectedFichaId : fichas[0].id };
      }
      return { ...state, entries, drafts,
        editReferenceId: state.editReferenceId && drafts[state.editReferenceId] ? state.editReferenceId : null };
    }
    case 'opened': {
      const id = getFichaReferenceId(action.ficha);
      const group = groupFichasByReference(state.entries).find(g => g.id === id);
      if (!group) return state;
      const cached = state.drafts[id];
      const draft = cached || {
        ...group,
        fichas: structuredClone(group.fichas).map(f => ({ ...f, referenceId: id })),
        selectedFichaId: action.ficha.id,
      };
      return {
        ...replaceDraft(state, { ...draft, selectedFichaId: draft.fichas.some(f => f.id === action.ficha.id)
          ? action.ficha.id : draft.fichas[0].id }),
        editReferenceId: id,
      };
    }
    case 'started':
      return { ...replaceDraft(state, action.draft), createReferenceId: action.draft.id };
    case 'staged':
      return replaceDraft(state, action.draft);
    case 'selected': {
      const draft = state.drafts[action.referenceId];
      if (!draft?.fichas.some(f => f.id === action.fichaId)) return state;
      return replaceDraft(state, { ...draft, selectedFichaId: action.fichaId });
    }
    case 'updated': {
      const draft = state.drafts[action.referenceId];
      if (!draft?.fichas.some(f => f.id === action.ficha.id)) return state;
      const code = action.ficha.code;
      return replaceDraft(state, {
        ...draft, code,
        fichas: draft.fichas.map(f => ({ ...(f.id === action.ficha.id ? action.ficha : f), referenceId: draft.id, code })),
      });
    }
    case 'added': {
      const draft = state.drafts[action.referenceId];
      if (!draft?.fichas.length || draft.fichas.some(f => f.id === action.id)) return state;
      const source = action.source === 'first' ? draft.fichas[0]
        : draft.fichas.find(f => f.id === draft.selectedFichaId) || draft.fichas[0];
      const nextOrder = Math.max(draft.fichas.length, ...draft.fichas.map(f => (f.displayOrder ?? 0) + 1));
      const copy = copyFicha(source, draft.id, action.id, action.createdAt, nextOrder);
      if (action.source === 'selected') {
        const number = draft.fichas.length + 1;
        copy.combination = `Fundo ${number}/Combinação ${number}`;
      }
      return replaceDraft(state, { ...draft, fichas: [...draft.fichas, copy], selectedFichaId: copy.id });
    }
    case 'saved': {
      const savedById = new Map(action.entries.map(f => [f.id, { ...f, referenceId: getFichaReferenceId(f) }]));
      const previousIds = new Set(state.entries.map(f => f.id));
      const entries = [
        ...[...savedById.values()].filter(f => !previousIds.has(f.id)),
        ...state.entries.map(f => savedById.get(f.id) || f),
      ].sort(compareFichas);
      const draft = state.drafts[action.sent.id];
      if (!draft) return { ...state, entries };
      const fichas = draft.fichas.map(current => {
        const saved = savedById.get(current.id);
        const sent = action.sent.fichas.find(f => f.id === current.id);
        if (!saved || !sent) return current;
        if (current === sent || JSON.stringify(current) === JSON.stringify(sent)) return saved;
        // Keep edits made while a request was in flight, but accept persisted
        // metadata and image URLs for content that was not changed meanwhile.
        return {
          ...current, libraryId: saved.libraryId, createdAt: saved.createdAt, updatedAt: saved.updatedAt,
          imageData: current.imageData === sent.imageData ? saved.imageData : current.imageData,
          closeupImageData: current.closeupImageData === sent.closeupImageData ? saved.closeupImageData : current.closeupImageData,
          images: current.images === sent.images ? saved.images : current.images,
          sublimationGallery: current.sublimationGallery === sent.sublimationGallery
            ? saved.sublimationGallery : current.sublimationGallery,
        };
      });
      return replaceDraft({ ...state, entries }, { ...draft, code: fichas[0].code, fichas });
    }
    case 'save-failed': {
      const current = state.drafts[action.sent.id];
      if (!current || JSON.stringify(current.fichas) !== JSON.stringify(action.sent.fichas)) return state;
      if (action.previous) {
        const selectedFichaId = action.previous.fichas.some(f => f.id === current.selectedFichaId)
          ? current.selectedFichaId : action.previous.selectedFichaId;
        return replaceDraft(state, { ...action.previous, selectedFichaId });
      }
      const drafts = { ...state.drafts };
      delete drafts[action.sent.id];
      return { ...state, drafts,
        editReferenceId: state.editReferenceId === action.sent.id ? null : state.editReferenceId,
        createReferenceId: state.createReferenceId === action.sent.id ? null : state.createReferenceId };
    }
    case 'created':
      if (state.createReferenceId !== action.referenceId) return state;
      return { ...state, createReferenceId: null, editReferenceId: action.focus === false ? state.editReferenceId : action.referenceId };
    case 'reordered': {
      const positions = new Map(action.ids.map((id, index) => [id, index]));
      const reorder = (fichas: FichaState[]) => fichas.map(f => positions.has(f.id)
        ? { ...f, displayOrder: positions.get(f.id) } : f).sort(compareFichas);
      return { ...state, entries: reorder(state.entries),
        drafts: Object.fromEntries(Object.values(state.drafts).map(draft => {
          const saved = reorder(draft.fichas.filter(f => positions.has(f.id)));
          const nextOrder = Math.max(0, ...saved.map(f => (f.displayOrder ?? 0) + 1));
          const unsaved = draft.fichas.filter(f => !positions.has(f.id))
            .map((f, index) => ({ ...f, displayOrder: nextOrder + index }));
          return [draft.id, { ...draft, fichas: [...saved, ...unsaved] }];
        })) };
    }
    case 'deleted': {
      const ids = new Set(action.ids);
      const drafts: FichaWorkspace['drafts'] = {};
      for (const draft of Object.values(state.drafts)) {
        const fichas = draft.fichas.filter(f => !ids.has(f.id));
        if (!fichas.length) continue;
        const selectedIndex = draft.fichas.findIndex(f => f.id === draft.selectedFichaId);
        const selectedFichaId = fichas.some(f => f.id === draft.selectedFichaId)
          ? draft.selectedFichaId : fichas[Math.min(Math.max(selectedIndex, 0), fichas.length - 1)].id;
        drafts[draft.id] = { ...draft, fichas, selectedFichaId };
      }
      return {
        entries: state.entries.filter(f => !ids.has(f.id)), drafts,
        editReferenceId: state.editReferenceId && drafts[state.editReferenceId] ? state.editReferenceId : null,
        createReferenceId: state.createReferenceId && drafts[state.createReferenceId] ? state.createReferenceId : null,
      };
    }
    default:
      return state;
  }
}
