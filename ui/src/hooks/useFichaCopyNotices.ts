import { useEffect, useState, useSyncExternalStore } from 'react';
import { createFichaCopyNoticeStore, EMPTY_FICHA_COPY_NOTICES } from '../utils/fichaCopyNotices';

export function useFichaCopyNotices() {
  const [store] = useState(() => createFichaCopyNoticeStore(() => {
    try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
  }));
  const copyNotices = useSyncExternalStore(store.subscribe, store.getSnapshot, () => EMPTY_FICHA_COPY_NOTICES);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      try {
        if (event.storageArea && event.storageArea !== window.localStorage) return;
        store.refreshStorage(event.key);
      } catch { /* Session notices stay usable if browser storage has been disabled. */ }
    };
    window.addEventListener('storage', onStorage);
    store.restore();
    return () => window.removeEventListener('storage', onStorage);
  }, [store]);

  return {
    copyNotices,
    copyNoticesRef: store.ref,
    beginCopyNotice: store.begin,
    finishCopyNotice: store.finish,
    isCurrentCopy: store.isCurrent,
    removeCopyNotice: store.remove,
    clearCompletedCopyNotices: store.clearCompleted,
    reconcileCopyNotices: store.reconcile,
  };
}
