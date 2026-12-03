'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getTabHref, resolveAppLocation, type ActiveTab } from '../utils/appRoutes';
import { externalSiteFromHash } from '../utils/siteLinks';

export function useAppNavigation(onInstallRequested: (open: boolean) => void) {
  const initial = useRef(typeof window === 'undefined' ? null : resolveAppLocation(window.location.pathname, window.location.hash));
  const [activeTab, setActiveTabState] = useState<ActiveTab>(initial.current?.tab || 'home');
  const [selectedPaletteId, setSelectedPaletteIdState] = useState<string | null>(initial.current?.paletteId || null);
  const activeTabRef = useRef(activeTab);
  const selectedPaletteRef = useRef(selectedPaletteId);
  const navigationRevision = useRef(0);
  const pushAddress = useCallback((href: string) => {
    const { pathname, search, hash } = window.location;
    if (`${pathname}${search}${hash}` !== href) window.history.pushState(null, '', href);
  }, []);
  const setActiveTab = useCallback((tab: ActiveTab) => {
    navigationRevision.current++;
    activeTabRef.current = tab;
    setActiveTabState(tab);
    onInstallRequested(false);
    pushAddress(getTabHref(tab, selectedPaletteRef.current));
  }, [pushAddress, onInstallRequested]);
  const setSelectedPaletteId = useCallback((id: string | null) => {
    selectedPaletteRef.current = id;
    setSelectedPaletteIdState(id);
    if (activeTabRef.current === 'cartelas') {
      navigationRevision.current++;
      pushAddress(getTabHref('cartelas', id));
    }
  }, [pushAddress]);
  useEffect(() => {
    const openAddress = () => {
      const external = externalSiteFromHash(window.location.hash);
      if (external) { window.location.replace(external); return; }
      const route = resolveAppLocation(window.location.pathname, window.location.hash);
      if (!route) return;
      navigationRevision.current++;
      activeTabRef.current = route.tab;
      setActiveTabState(route.tab);
      if (route.tab === 'cartelas') {
        selectedPaletteRef.current = route.paletteId;
        setSelectedPaletteIdState(route.paletteId);
      }
      const href = route.install ? '/instalar' : getTabHref(route.tab, route.paletteId);
      if (route.legacy || window.location.pathname !== href) window.history.replaceState(null, '', href);
      onInstallRequested(!!route.install);
    };
    openAddress();
    window.addEventListener('popstate', openAddress);
    window.addEventListener('hashchange', openAddress);
    return () => { window.removeEventListener('popstate', openAddress); window.removeEventListener('hashchange', openAddress); };
  }, [onInstallRequested]);
  return { activeTab, activeTabRef, setActiveTab, selectedPaletteId, setSelectedPaletteId, navigationRevision };
}
