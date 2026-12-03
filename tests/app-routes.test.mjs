import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const paths = { home: '/', cartelas: '/cartelas', identifier: '/identificador', 'create-reference': '/criar-referencia', ficha: '/editar-ficha', 'ficha-library': '/biblioteca', 'site-colors': '/cores-web', chat: '/chat', 'industrial-fichas': '/fichas-industriais', downloads: '/downloads', prompts: '/biblioteca-prompts', aviamentos: '/aviamentos', 'access-admin': '/administracao', tendencias: '/tendencias' };
test('each menu and expanded submenu has a real address that can be copied or opened in another tab', () => {
  const { SidebarNav } = moduleLoader({ react: { ...React, useState: () => [true, () => {}] } })('../ui/src/components/SidebarNav.tsx');
  const html = renderToStaticMarkup(React.createElement(SidebarNav, { activeTab: 'home', onSelectTab() {}, unreadChatCount: 0, fichasCount: 0, colorsCount: 0, isMobileMenuOpen: false, onCloseMobileMenu() {} }));
  for (const [tab, path] of Object.entries(paths).filter(([tab]) => tab !== 'tendencias')) {
    const tag = html.match(new RegExp(`<a\\b[^>]*id="nav-item-${tab}"[^>]*>`))?.[0];
    assert.ok(tag, `${tab} must be a link`); assert.ok(tag.includes(`href="${path}"`));
  }
});
test('known addresses and individual palette IDs resolve consistently, with invalid paths rejected', () => {
  const routes = moduleLoader()('../ui/src/utils/appRoutes.ts');
  for (const [tab, path] of Object.entries(paths)) {
    assert.equal(routes.getTabHref(tab), path);
    assert.equal(routes.parseAppPath(path).tab, tab);
    assert.equal(routes.parseAppPath(`${path}/`).tab, tab);
  }
  const encoded = routes.getTabHref('cartelas', 'cartela nova/01');
  assert.equal(encoded, '/cartelas/cartela%20nova%2F01');
  assert.equal(routes.parseAppPath(encoded).paletteId, 'cartela nova/01');
  for (const path of ['/nao-existe', '/api/industrial-fichas', '/cartelas/a/b', '/cartelas/%ZZ']) assert.equal(routes.parseAppPath(path), null);
  assert.equal(routes.resolveAppLocation('/', '#fichas-industriais').tab, 'industrial-fichas');
  assert.equal(routes.resolveAppLocation('/', '#prompts').tab, 'prompts');
});
test('modified clicks keep native new-tab and window behavior', () => {
  const { isAppNavigationClick } = moduleLoader()('../ui/src/utils/appRoutes.ts');
  const event = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
  assert.equal(isAppNavigationClick(event), true);
  for (const flag of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey', 'defaultPrevented']) assert.equal(isAppNavigationClick({ ...event, [flag]: true }), false);
  assert.equal(isAppNavigationClick({ ...event, button: 1 }), false);
});

function navigation(path, hash = '') {
  const historyEntries = [{ pathname: path, hash, search: '' }]; let index = 0;
  const listeners = new Map(); const hooks = []; const effects = []; let cursor = 0; let dirty = false; let result; let installCount = 0; let installOpen = false;
  const location = { ...historyEntries[0], replace(url) { this.redirect = url; } };
  function apply(url, replace) { const next = new URL(url, 'https://alpha.test'); const item = { pathname: next.pathname, hash: next.hash, search: next.search }; if (replace) historyEntries[index] = item; else { historyEntries.splice(index + 1); historyEntries.push(item); index++; } Object.assign(location, item); }
  const window = { location, history: { pushState(_s, _t, url) { apply(url, false); }, replaceState(_s, _t, url) { apply(url, true); } }, addEventListener(name, fn) { listeners.set(name, fn); }, removeEventListener(name) { listeners.delete(name); } };
  const react = {
    useRef(value) { const i = cursor++; return hooks[i] ||= { current: value }; },
    useState(initial) { const i = cursor++; hooks[i] ||= { value: typeof initial === 'function' ? initial() : initial }; return [hooks[i].value, update => { const next = typeof update === 'function' ? update(hooks[i].value) : update; if (!Object.is(next, hooks[i].value)) { hooks[i].value = next; dirty = true; } }]; },
    useEffect(fn, deps) { const i = cursor++; const old = hooks[i]; if (!old || deps.some((v, n) => !Object.is(v, old.deps[n]))) effects.push(() => { old?.cleanup?.(); hooks[i] = { deps, cleanup: fn() }; }); },
    useCallback(fn, deps) { const i = cursor++; const old = hooks[i]; if (!old || deps.some((v, n) => !Object.is(v, old.deps[n]))) hooks[i] = { deps, value: fn }; return hooks[i].value; },
  };
  const { useAppNavigation } = moduleLoader({ react }, { window })('../ui/src/hooks/useAppNavigation.ts');
  const onInstall = open => { installOpen = open; if (open) installCount++; };
  function render() { let loops = 0; do { cursor = 0; dirty = false; effects.length = 0; result = useAppNavigation(onInstall); effects.forEach(run => run()); } while (dirty && ++loops < 10); }
  render();
  return { get value() { return result; }, location, get length() { return historyEntries.length; }, get installCount() { return installCount; }, get installOpen() { return installOpen; },
    act(fn) { fn(result); render(); },
    back() { if (index) { index--; Object.assign(location, historyEntries[index]); listeners.get('popstate')?.(); render(); } },
    forward() { if (index < historyEntries.length - 1) { index++; Object.assign(location, historyEntries[index]); listeners.get('popstate')?.(); render(); } },
    cleanup() { hooks.forEach(h => h?.cleanup?.()); assert.equal(listeners.size, 0); },
  };
}
test('navigation restores menus and the exact palette through Back and Forward without duplicate entries', () => {
  const view = navigation('/fichas-industriais'); assert.equal(view.value.activeTab, 'industrial-fichas');
  view.act(nav => nav.setActiveTab('identifier')); assert.equal(view.location.pathname, '/identificador');
  view.act(nav => { nav.setSelectedPaletteId('cartela-01'); nav.setActiveTab('cartelas'); });
  assert.equal(view.location.pathname, '/cartelas/cartela-01');
  view.act(nav => nav.setSelectedPaletteId('cartela-02')); assert.equal(view.location.pathname, '/cartelas/cartela-02');
  const length = view.length; view.act(nav => nav.setSelectedPaletteId('cartela-02')); assert.equal(view.length, length);
  view.back(); assert.equal(view.value.selectedPaletteId, 'cartela-01'); assert.equal(view.value.activeTab, 'cartelas');
  view.back(); assert.equal(view.value.activeTab, 'identifier');
  view.forward(); assert.equal(view.value.selectedPaletteId, 'cartela-01');
  view.act(nav => nav.setActiveTab('aviamentos')); assert.equal(view.location.pathname, '/aviamentos');
  view.back(); assert.equal(view.value.activeTab, 'cartelas'); assert.equal(view.value.selectedPaletteId, 'cartela-01'); view.cleanup();
});
test('direct entry and old hash links choose the right screen without adding a history entry', () => {
  const direct = navigation('/cartelas/cartela-03'); assert.equal(direct.value.selectedPaletteId, 'cartela-03'); direct.cleanup();
  const legacy = navigation('/', '#fichas-industriais'); assert.equal(legacy.value.activeTab, 'industrial-fichas'); assert.equal(legacy.location.pathname, '/fichas-industriais'); assert.equal(legacy.length, 1); legacy.cleanup();
  const install = navigation('/', '#instalar'); assert.equal(install.installCount, 1); install.cleanup();
  const external = navigation('/', '#alpha-flux'); assert.equal(external.location.redirect, 'https://alphaflux-henrique-design.alphabeto-4242.chatgpt.site/'); external.cleanup();
});

test('the install modal follows Back and Forward when leaving or returning to its address', () => {
  const view = navigation('/instalar'); assert.equal(view.installOpen, true);
  view.act(nav => nav.setActiveTab('identifier')); assert.equal(view.installOpen, false);
  view.back(); assert.equal(view.installOpen, true);
  view.forward(); assert.equal(view.installOpen, false); view.cleanup();
});

test('a directly linked shared palette is measured when asynchronous catalog loading mounts its detail', () => {
  const hooks = []; let cursor = 0; let effects = []; const observed = [];
  const react = {
    useState(value) { const i = cursor++; hooks[i] ??= { value }; return [hooks[i].value, value => { hooks[i].value = typeof value === 'function' ? value(hooks[i].value) : value; }]; },
    useRef(value) { return hooks[cursor++] ??= { current: value }; },
    useMemo(fn) { return fn(); },
    useEffect(fn, deps) { const i = cursor++; const old = hooks[i]; if (!old || deps.some((v, n) => !Object.is(v, old.deps[n]))) effects.push(() => { old?.cleanup?.(); hooks[i] = { deps, cleanup: fn() }; }); },
  };
  class ResizeObserver { observe(element) { observed.push(element.name); } disconnect() {} }
  const { CartelasView } = moduleLoader({ react }, { ResizeObserver, window: {
    innerWidth: 1440, innerHeight: 900, location: { pathname: '/cartelas/shared-custom', hash: '' },
    addEventListener() {}, removeEventListener() {},
  } })('../ui/src/components/CartelasView.tsx');
  const palette = id => ({ id, title: id, season: 'summer', seasonLabel: 'Verão', items: [] });
  const props = { palettes: [palette('official')], selectedPaletteId: 'shared-custom', printerOverrides: {}, activePrinterName: 'Cores Digitais' };
  function render() {
    cursor = 0; effects = []; const tree = CartelasView(props);
    hooks.forEach(hook => { if (hook && Object.hasOwn(hook, 'current')) hook.current = null; });
    function attach(node) {
      if (Array.isArray(node)) { node.forEach(attach); return; }
      if (!node || typeof node !== 'object') return;
      if (node.props?.ref) node.props.ref.current = { name: node.props.className, getBoundingClientRect() { return { width: 1000, height: 650 }; } };
      attach(node.props?.children);
    }
    attach(tree); effects.forEach(effect => effect());
  }
  render(); assert.equal(observed.length, 1);
  props.palettes = [...props.palettes, palette('shared-custom')]; render();
  assert.equal(observed.some(name => name.includes('palette-detail-scroll')), true);
  props.palettes = [palette('official')]; render();
  assert.equal(observed.length, 3, 'overview measurement reattaches if a shared palette is removed');
});
