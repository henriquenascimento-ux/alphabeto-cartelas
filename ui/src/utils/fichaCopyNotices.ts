import type { FichaState } from '../types';
import type { FichaCopyResult } from './fichaSave';
import { createFichaId, groupFichasByReference } from './fichaGroups';

export const LEGACY_FICHA_COPIES_KEY = 'alphabeto_pending_ficha_copies_v1';
const STORAGE_PREFIX = 'alphabeto_ficha_copy_v2:';
const PENDING_REASON = 'A gravação da cópia na pasta ainda não foi concluída.';
const CHANGED_REASON = 'A referência foi alterada na Biblioteca. Grave a versão atual na pasta novamente.';

export interface FichaCopyTicket { referenceId: string; token: string; }
export interface TrackedFichaCopyNotice extends FichaCopyTicket {
  version: 2;
  code: string;
  sourceFingerprint: string | null;
  changedAt: number;
  copy: FichaCopyResult;
}
export type FichaCopyNotices = Readonly<Record<string, TrackedFichaCopyNotice>>;
export type FichaCopyStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;
export const EMPTY_FICHA_COPY_NOTICES: FichaCopyNotices = Object.freeze(Object.create(null));

export function fichaCopyStorageKey(referenceId: string): string {
  return STORAGE_PREFIX + encodeURIComponent(referenceId);
}

export function fichaCopyFingerprint(entries: readonly Pick<FichaState, 'id' | 'updatedAt'>[]): string {
  return JSON.stringify(entries.map(entry => [entry.id, entry.updatedAt ?? null])
    .sort(([left], [right]) => String(left).localeCompare(String(right), 'en')));
}

function parseNotice(raw: string | null, referenceId: string): TrackedFichaCopyNotice | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<TrackedFichaCopyNotice>;
    if (value.version !== 2 || value.referenceId !== referenceId || typeof value.code !== 'string'
      || typeof value.token !== 'string' || !value.token || typeof value.changedAt !== 'number'
      || !Number.isFinite(value.changedAt)
      || (typeof value.sourceFingerprint !== 'string' && value.sourceFingerprint !== null)) return null;
    const copy = value.copy;
    if (!copy || (copy.status !== 'saved' && copy.status !== 'pending')) return null;
    if (copy.status === 'saved' && (typeof copy.filename !== 'string' || !value.sourceFingerprint)) return null;
    if (copy.status === 'pending' && typeof copy.reason !== 'string') return null;
    return value as TrackedFichaCopyNotice;
  } catch { return null; }
}

function referenceFromKey(key: string): string | null {
  if (!key.startsWith(STORAGE_PREFIX)) return null;
  try { return decodeURIComponent(key.slice(STORAGE_PREFIX.length)); } catch { return null; }
}

/** Browser storage is injected so the same state transitions can be verified without a browser. */
export function createFichaCopyNoticeStore(getStorage: () => FichaCopyStorage | null) {
  let snapshot: FichaCopyNotices = EMPTY_FICHA_COPY_NOTICES;
  const listeners = new Set<() => void>();
  // If persistence fails, keep the session's actual result instead of rereading an older stored value.
  const volatile = new Set<string>();

  const storage = () => {
    try { return getStorage(); } catch { return null; }
  };

  const publish = (referenceId: string, notice: TrackedFichaCopyNotice | null) => {
    if (JSON.stringify(snapshot[referenceId] ?? null) === JSON.stringify(notice)) return;
    const next: Record<string, TrackedFichaCopyNotice> = Object.assign(Object.create(null), snapshot);
    delete next[referenceId];
    if (notice) next[referenceId] = Object.freeze({ ...notice, copy: Object.freeze({ ...notice.copy }) });
    snapshot = Object.freeze(next);
    listeners.forEach(listener => listener());
  };

  const current = (referenceId: string): TrackedFichaCopyNotice | null => {
    const target = storage();
    if (target && !volatile.has(referenceId)) {
      try { publish(referenceId, parseNotice(target.getItem(fichaCopyStorageKey(referenceId)), referenceId)); }
      catch { /* Keep the session state when access to storage is disabled. */ }
    }
    return snapshot[referenceId] ?? null;
  };

  const commit = (notice: TrackedFichaCopyNotice, expectedToken?: string | null): boolean => {
    // This is a best-effort compare before writing; localStorage is not a cross-tab transaction.
    if (expectedToken !== undefined && (current(notice.referenceId)?.token ?? null) !== expectedToken) return false;
    const target = storage();
    try {
      if (!target) throw new Error('Browser storage unavailable');
      target.setItem(fichaCopyStorageKey(notice.referenceId), JSON.stringify(notice));
      volatile.delete(notice.referenceId);
    } catch { volatile.add(notice.referenceId); }
    publish(notice.referenceId, notice);
    return true;
  };

  const begin = (referenceId: string, code: string, entries: readonly FichaState[], reason = PENDING_REASON): FichaCopyTicket => {
    const notice: TrackedFichaCopyNotice = {
      version: 2, referenceId, code, token: createFichaId(), changedAt: Date.now(),
      sourceFingerprint: fichaCopyFingerprint(entries), copy: { status: 'pending', reason },
    };
    commit(notice);
    return { referenceId, token: notice.token };
  };

  const finish = (ticket: FichaCopyTicket, copy: FichaCopyResult): TrackedFichaCopyNotice | null => {
    const notice = current(ticket.referenceId);
    if (!notice) return null;
    if (notice.token !== ticket.token) {
      // An old stream can close after another tab's newer write. Keep that uncertainty visible.
      if (copy.status === 'saved' && notice.copy.status === 'saved') {
        commit({ ...notice, token: createFichaId(), changedAt: Date.now(), copy: {
          status: 'pending', reason: 'Outra cópia terminou durante a gravação. Grave a versão atual da Biblioteca novamente.',
        } }, notice.token);
      }
      return current(ticket.referenceId);
    }
    commit({ ...notice, changedAt: Date.now(), copy }, ticket.token);
    return current(ticket.referenceId);
  };

  const remove = (referenceId: string, expectedToken: string): boolean => {
    if (current(referenceId)?.token !== expectedToken) return false;
    const target = storage();
    try {
      if (!target) throw new Error('Browser storage unavailable');
      target.removeItem(fichaCopyStorageKey(referenceId));
      volatile.delete(referenceId);
    } catch { volatile.add(referenceId); }
    publish(referenceId, null);
    return true;
  };

  const restore = () => {
    const target = storage();
    if (!target) return;
    try {
      const records: TrackedFichaCopyNotice[] = [];
      const present = new Set<string>();
      for (let index = 0; index < target.length; index++) {
        const key = target.key(index);
        if (!key) continue;
        const referenceId = referenceFromKey(key);
        if (referenceId === null) continue;
        present.add(referenceId);
        const notice = parseNotice(target.getItem(key), referenceId);
        if (notice) records.push(notice);
      }
      for (const id of Object.keys(snapshot)) {
        if (!present.has(id) && !volatile.has(id)) publish(id, null);
      }
      records.sort((a, b) => a.changedAt - b.changedAt).forEach(notice => {
        if (!volatile.has(notice.referenceId)) publish(notice.referenceId, notice);
      });
      const legacy: unknown = JSON.parse(target.getItem(LEGACY_FICHA_COPIES_KEY) || '[]');
      if (Array.isArray(legacy)) {
        for (const item of legacy.slice(0, 500)) {
          if (!item || typeof item.referenceId !== 'string' || typeof item.code !== 'string' || current(item.referenceId)) continue;
          commit({ version: 2, referenceId: item.referenceId, code: item.code, token: createFichaId(),
            sourceFingerprint: null, changedAt: Date.now(), copy: { status: 'pending', reason: PENDING_REASON } }, null);
        }
        if (!volatile.size) target.removeItem(LEGACY_FICHA_COPIES_KEY);
      }
    } catch { /* Existing session notices remain available when storage fails or contains invalid JSON. */ }
  };

  const refreshStorage = (key: string | null) => {
    if (key === null || key === LEGACY_FICHA_COPIES_KEY) { restore(); return; }
    const referenceId = referenceFromKey(key);
    if (referenceId === null) return;
    // Events can be queued out of date. Read the currently stored value, not event.newValue.
    volatile.delete(referenceId);
    current(referenceId);
  };

  const reconcile = (entries: readonly FichaState[]) => {
    const groups = new Map(groupFichasByReference(entries).map(group => [group.id, group]));
    for (const referenceId of Object.keys(snapshot)) {
      const notice = current(referenceId);
      if (!notice) continue;
      const group = groups.get(referenceId);
      if (!group) { remove(referenceId, notice.token); continue; }
      const fingerprint = fichaCopyFingerprint(group.fichas);
      if (notice.sourceFingerprint !== fingerprint) {
        commit({ ...notice, token: createFichaId(), code: group.code, sourceFingerprint: fingerprint,
          changedAt: Date.now(), copy: { status: 'pending', reason: CHANGED_REASON } }, notice.token);
      }
    }
  };

  return {
    getSnapshot: () => snapshot,
    ref: { get current() { return snapshot; } },
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    restore, refreshStorage, begin, finish, remove, reconcile,
    isCurrent: (ticket: FichaCopyTicket) => current(ticket.referenceId)?.token === ticket.token,
    clearCompleted: () => {
      for (const notice of Object.values(snapshot)) {
        if (notice.copy.status === 'saved') remove(notice.referenceId, notice.token);
      }
    },
  };
}
