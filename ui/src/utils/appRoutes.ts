export const TAB_PATHS = {
  home: '/', cartelas: '/cartelas', identifier: '/identificador',
  'create-reference': '/criar-referencia', ficha: '/editar-ficha',
  'ficha-library': '/biblioteca', 'site-colors': '/cores-web',
  chat: '/chat', 'industrial-fichas': '/fichas-industriais',
  downloads: '/downloads', prompts: '/biblioteca-prompts', aviamentos: '/aviamentos',
  'access-admin': '/administracao', tendencias: '/tendencias',
} as const;
export type ActiveTab = keyof typeof TAB_PATHS;
export type AppRoute = { tab: ActiveTab; paletteId: string | null; install?: boolean; legacy?: boolean };

export function getTabHref(tab: ActiveTab, paletteId: string | null = null): string {
  return tab === 'cartelas' && paletteId ? `${TAB_PATHS.cartelas}/${encodeURIComponent(paletteId)}` : TAB_PATHS[tab];
}
export function parseAppPath(pathname: string): AppRoute | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/instalar') return { tab: 'home', paletteId: null, install: true };
  if (path === '/inicio') return { tab: 'home', paletteId: null };
  const tab = (Object.keys(TAB_PATHS) as ActiveTab[]).find(tab => TAB_PATHS[tab] === path);
  if (tab) return { tab, paletteId: null };
  const parts = path.split('/');
  if (parts.length === 3 && parts[1] === 'cartelas' && parts[2]) {
    try {
      const id = decodeURIComponent(parts[2]);
      if (id.length <= 180 && !/[\u0000-\u001f\u007f]/.test(id)) return { tab: 'cartelas', paletteId: id };
    } catch { /* Malformed addresses are not valid app routes. */ }
  }
  return null;
}
export function resolveAppLocation(pathname: string, hash = ''): AppRoute | null {
  const oldPath = hash.split('?')[0].slice(1);
  if (oldPath === 'instalar') return { tab: 'home', paletteId: null, install: true, legacy: true };
  const legacyTab = (Object.keys(TAB_PATHS) as ActiveTab[]).find(tab => tab === oldPath || TAB_PATHS[tab].slice(1) === oldPath);
  if (hash && legacyTab) return { tab: legacyTab, paletteId: null, legacy: true };
  return parseAppPath(pathname);
}
export function isAppNavigationClick(event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean }): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.defaultPrevented;
}
