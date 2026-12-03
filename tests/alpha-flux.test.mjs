import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleLoader } from './fluxo-test-helpers.mjs';

const load = moduleLoader();
const model = load('../ui/src/utils/fluxoFicha.ts');

test('the menu keeps Cartelas tools and the external shortcuts in order', () => {
  const { SidebarNav } = load('../ui/src/components/SidebarNav.tsx');
  const props = {
    activeTab: 'home', onSelectTab() {}, unreadChatCount: 0, fichasCount: 0,
    colorsCount: 0, isMobileMenuOpen: false, onCloseMobileMenu() {},
  };
  for (const activeTab of ['home', 'cartelas', 'identifier', 'ficha-library']) {
    const collapsed = renderToStaticMarkup(React.createElement(SidebarNav, { ...props, activeTab }));
    assert.match(collapsed, /aria-label="Expandir Cartelas" aria-expanded="false"/);
    assert.doesNotMatch(collapsed, /id="nav-item-(?:identifier|create-reference|ficha|ficha-library|site-colors)"/);
  }
  const { SidebarNav: ExpandedSidebar } = moduleLoader({ react: { ...React, useState: () => [true, () => {}] } })('../ui/src/components/SidebarNav.tsx');
  const html = renderToStaticMarkup(React.createElement(ExpandedSidebar, props));
  const ids = [...html.matchAll(/id="nav-item-([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids, ['home', 'cartelas', 'identifier', 'create-reference', 'ficha', 'ficha-library', 'site-colors', 'chat', 'industrial-fichas', 'downloads', 'prompts', 'aviamentos', 'access-admin', 'alpha-flux', 'vision-mobile', 'cadastro-inteligente', 'alpha-ia', 'alphaponto', 'alphacalculadora', 'alphachat', 'alphaholerites']);
  for (const id of ['identifier', 'create-reference', 'ficha', 'ficha-library', 'site-colors']) {
    assert.match(html, new RegExp(`id="nav-item-${id}"[^>]*data-menu-parent="cartelas"`));
  }
  assert.match(html, />Criar referência</);
  assert.match(html, />Editar ficha</);
  for (const [id, href] of [
    ['alpha-flux', 'https://alphaflux-henrique-design.alphabeto-4242.chatgpt.site/'],
    ['vision-mobile', 'https://wilson-fichas-60000.alphabeto-4242.chatgpt.site/vision'],
    ['cadastro-inteligente', 'https://cadastro-inteligente-produtos.alphabeto-4242.chatgpt.site/'],
    ['alpha-ia', 'https://minimoda-studio-criar.alphabeto-4242.chatgpt.site/#criar-pacote'],
    ['alphaponto', 'https://alphaponto.alphabeto-4242.chatgpt.site/alphaponto/cartao-ponto'],
    ['alphacalculadora', 'https://alphacalculadora-henrique.alphabeto-4242.chatgpt.site/'],
    ['alphachat', 'https://alphachat.alphabeto-4242.chatgpt.site/'],
    ['alphaholerites', 'https://alphaholerites.alphabeto-4242.chatgpt.site/'],
  ]) {
    const link = html.match(new RegExp(`<a\\b[^>]*id="nav-item-${id}"[^>]*>`))?.[0];
    assert.ok(link);
    assert.ok(link.includes(`href="${href}"`));
    assert.match(link, /data-menu-parent="main"/);
    assert.match(link, /target="_blank"/);
    assert.match(link, /rel="noopener noreferrer"/);
  }
  assert.doesNotMatch(html, /nav-item-fluxo-ficha|Expandir Fluxo Ficha|Recolher Fluxo Ficha/);
  assert.equal((html.match(/>Biblioteca</g) || []).length, 1, 'the Cartelas library remains available');
});

test('old Fluxo Ficha and Alpha Flux links resolve to the standalone site while other routes stay local', () => {
  const { externalSiteFromHash } = load('../ui/src/utils/siteLinks.ts');
  for (const hash of ['#fluxo-ficha', '#fluxo-ficha?ref=fluxo-abcd', '#fluxo-ficha-library', '#alpha-flux']) {
    assert.equal(externalSiteFromHash(hash), 'https://alphaflux-henrique-design.alphabeto-4242.chatgpt.site/');
  }
  for (const hash of ['', '#home', '#fichas-industriais', '#prompts', '#tendencias', '#alpha-flux-outro']) assert.equal(externalSiteFromHash(hash), null);
});

test('cards use the saved reference, drawings and staff, without adding demonstration records', () => {
  const { defaultAlphaConfig, createWorkflow, toAlphaCard } = load('../ui/src/alphaFlux/workflow.ts');
  const config = defaultAlphaConfig();
  assert.equal(config.sectors[0].id, 'pre_ficha');
  assert.ok(config.users.some(user => user.id === 'henrique_nascimento'));
  const project = model.createFluxoFicha();
  Object.assign(project.fields, { reference: 'REF-42', description: 'Vestido floral', sizes: 'P-M-G', stylist: 'ANA', designer: 'DANIEL', coordinate: 'Flores', map: 'JANEIRO', collection: 'VERÃO 27' });
  project.drawings.front = '/assets/fluxo-ficha/modelos/exemplo.png';
  const stamp = '2026-10-09T20:00:00.000Z';
  const workflow = createWorkflow(config, stamp);
  const card = toAlphaCard({ id: 'fluxo-example', fields: project.fields, drawings: project.drawings, updatedAt: stamp }, workflow, config);
  assert.equal(card.id, 'fluxo-example'); assert.equal(card.ref, 'REF-42');
  assert.equal(card.flatLayFront, project.drawings.front); assert.equal(card.estilista, 'ANA');
  assert.equal(card.desenhista, 'DANIEL'); assert.equal(card.tamanho, 'P-M-G');
  assert.equal(card.currentSector, 'pre_ficha'); assert.equal(card.colecao, 'VERÃO 27');
  project.fields.description = 'Vestido atualizado';
  assert.equal(toAlphaCard({ id: card.id, fields: project.fields, updatedAt: stamp }, workflow, config).descComercial, 'Vestido atualizado');
});

test('moving a reference records its prior stage and preserves comments and favorites', () => {
  const { defaultAlphaConfig, createWorkflow, applyWorkflowAction } = load('../ui/src/alphaFlux/workflow.ts');
  const config = defaultAlphaConfig(); const actor = config.users[0];
  const initial = createWorkflow(config, '2026-10-09T20:00:00.000Z');
  const commented = applyWorkflowAction(initial, { type: 'comment', text: 'Liberado para desenho', title: 'Aprovação' }, config, actor, 'fluxo-example', 'REF-42', '2026-10-09T20:05:00.000Z');
  const favored = applyWorkflowAction(commented, { type: 'favorite', value: true }, config, actor, 'fluxo-example', 'REF-42', '2026-10-09T20:06:00.000Z');
  const moved = applyWorkflowAction(favored, { type: 'move', sectorId: config.sectors[1].id, rank: 12 }, config, actor, 'fluxo-example', 'REF-42', '2026-10-09T20:10:00.000Z');
  assert.equal(initial.comments.length, 0); assert.equal(moved.comments[0].anotacao, 'Liberado para desenho');
  assert.equal(moved.favorite, true); assert.equal(moved.sectorId, config.sectors[1].id);
  assert.equal(moved.movements.length, 1); assert.equal(moved.movements[0].dtSaida, '2026-10-09T20:10:00.000Z');
  assert.match(moved.movements[0].etapa, /Pré ficha/);
  assert.throws(() => applyWorkflowAction(moved, { type: 'move', sectorId: 'missing', rank: 1 }, config, actor, 'fluxo-example', 'REF-42', '2026-10-09T21:00:00.000Z'), /Setor/);
});

test('dragging before a named card works within the same column and with hidden cards between results', () => {
  const { rankBeforeCard, sameStaffName } = load('../ui/src/alphaFlux/workflow.ts');
  const items = ['A', 'B', 'C'].map((id, i) => ({ id, currentSector: 'pre_ficha', rank: i * 1024 }));
  assert.ok(rankBeforeCard(items, 'A', 'pre_ficha', 'B') < items[1].rank);
  const rank = rankBeforeCard(items, 'A', 'pre_ficha', 'C'); assert.ok(rank > items[1].rank && rank < items[2].rank);
  assert.equal(sameStaffName('HENRIQUE', 'Henrique Nascimento'), true); assert.equal(sameStaffName('CAROL', 'Carolina'), true);
  assert.equal(sameStaffName('ANA', 'Samara'), false);
});

test('reports count the completed origin interval, the current destination and references without a collection', () => {
  const { defaultAlphaConfig, createWorkflow, applyWorkflowAction, toAlphaCard } = load('../ui/src/alphaFlux/workflow.ts');
  const { generateReportData } = load('../ui/src/alphaFlux/utils/reportUtils.ts'); const config = defaultAlphaConfig();
  const project = model.createFluxoFicha(); project.fields.reference = 'REPORT';
  const moved = applyWorkflowAction(createWorkflow(config, '2026-10-09T20:00:00.000Z'), { type: 'move', sectorId: 'mesa_desenho', rank: 1 }, config, config.users[0], 'fluxo-report', 'REPORT', '2026-10-09T21:00:00.000Z');
  const card = toAlphaCard({ id: 'fluxo-report', fields: project.fields, updatedAt: moved.enteredAt }, moved, config);
  const report = generateReportData([card], moved.movements, config.sectors, ['Coleção Geral'], ['pre_ficha', 'mesa_desenho']);
  assert.equal(report.collections[0].totalModelos, 1);
  assert.equal(report.collections[0].sectorData.pre_ficha.saidas, 1); assert.equal(report.collections[0].sectorData.mesa_desenho.saidas, 0);
});

test('delayed analysis saves preserve refreshed records and ignore GET responses older than a completed write', async () => {
  const slots = []; let index = 0;
  const react = {
    createContext: value => value,
    useContext: () => ({ isAdminUnlocked: true, onRequestAdminUnlock() {}, onShowToast() {} }),
    useCallback: fn => fn, useEffect() {},
    useState: initial => { const i = index++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useRef: initial => { const i = index++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
  };
  let server = { entries: [{ id: 'A', nomeEstampa: 'Inicial' }], updatedAt: '2026-10-09T20:00:00.000Z' };
  const posts = []; let deferGet = false; let releaseGet;
  const fetch = async (_url, options = {}) => {
    if (options.method === 'POST') {
      const body = JSON.parse(options.body); posts.push(body);
      if (body.expectedUpdatedAt !== server.updatedAt) return Response.json({ message: 'CAS conflict' }, { status: 409 });
      server = { entries: body.entries, updatedAt: new Date(Date.parse(server.updatedAt) + 60000).toISOString() };
    } else if (deferGet) {
      deferGet = false; const response = Response.json({ ok: true, ...server });
      return new Promise(resolve => { releaseGet = () => resolve(response); });
    }
    return Response.json({ ok: true, ...server });
  };
  const { useTendenciasRecords } = moduleLoader({ react }, { fetch })('../ui/src/alphaFlux/components/tendencias/storage.tsx');
  const render = () => { index = 0; return useTendenciasRecords('analises', []); };
  await render().reload(); const oldRender = render(); const delayedSave = oldRender.save;
  server = { entries: [...server.entries, { id: 'B', nomeEstampa: 'Adicionada noutro computador' }], updatedAt: '2026-10-09T20:01:00.000Z' };
  await oldRender.reload();
  assert.equal(await delayedSave(previous => [{ id: 'N', nomeEstampa: 'Nova análise' }, ...previous]), true);
  assert.deepEqual(server.entries.map(record => record.id), ['N', 'A', 'B']);
  assert.equal(posts[0].expectedUpdatedAt, '2026-10-09T20:01:00.000Z');
  const current = render(); deferGet = true; const pendingReload = current.reload();
  assert.equal(await current.save(previous => [{ id: 'M', nomeEstampa: 'Outra análise' }, ...previous]), true);
  releaseGet(); await pendingReload;
  assert.deepEqual(render().records.map(record => record.id), ['M', 'N', 'A', 'B']);
});
