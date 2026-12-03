import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const developmentPreviewMeta =
  /<meta(?=[^>]*\bname=["']codex-preview["'])(?=[^>]*\bcontent=["']development["'])[^>]*>/i;

test("renders the production site without development metadata or a static opening logo", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  const response = await worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("content-type") ?? "",
    /^text\/html\b/i,
  );
  const html = await response.text();
  assert.match(html, /ALPHA CARTELAS/);
  assert.doesNotMatch(html, developmentPreviewMeta);
  assert.doesNotMatch(html, /<img[^>]*src=["']\/assets\/logo\.svg/);
  assert.match(html, /property="og:image" content="https:\/\/cartelas-fabrijet\.alphabeto-4242\.chatgpt\.site\/og-alphabeto-20261113\.jpg"/);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.doesNotMatch(html, /content="[^" ]*\/og\.png"/);
});

test("offers the editable Illustrator catalog", async () => {
  const htmlUrl = new URL("../public/cartela_pantones_fabrijet.html", import.meta.url);
  const illustratorUrl = new URL("../public/alpha_cartelas_editavel.ai", import.meta.url);
  const html = await readFile(htmlUrl, "utf8");
  const illustrator = await stat(illustratorUrl);

  assert.equal((html.match(/href="alpha_cartelas_editavel\.ai"/g) ?? []).length, 1);
  assert.match(html, /id="paletteAiDownload"/);
  assert.match(html, /function illustratorFilename|const illustratorFilename/);
  assert.match(html, /Baixar esta \.AI/);
  assert.ok(illustrator.isFile());
  assert.ok(illustrator.size > 100_000);
});

test("keeps the compact header limited to the logo", async () => {
  const htmlUrl = new URL("../public/cartela_pantones_fabrijet.html", import.meta.url);
  const html = await readFile(htmlUrl, "utf8");
  assert.doesNotMatch(html, /class="brand-(?:rule|copy|name|meta|credit)"/);
  assert.match(html, /DESENVOLVIDO POR HENRIQUE DESIGN/);
});

test("keeps one shared catalog with independent printer hexadecimal profiles", async () => {
  const htmlUrl = new URL("../public/cartela_pantones_fabrijet.html", import.meta.url);
  const html = await readFile(htmlUrl, "utf8");
  const printerDataMatch = html.match(
    /<script id="printerData" type="application\/json"[^>]*>([\s\S]*?)<\/script>/,
  );

  assert.ok(printerDataMatch, "printerData must be embedded");
  assert.deepEqual(JSON.parse(printerDataMatch[1]), [
    { id: "cores-digitais", name: "Cores Digitais", hexes: {} },
    { id: "cores-reais", name: "Cores Reais", hexes: {} },
  ]);
  const tpgDataMatch = html.match(
    /<script id="tpgData" type="application\/json">([\s\S]*?)<\/script>/,
  );
  assert.ok(tpgDataMatch, "tpgData must be embedded");
  const tpgData = JSON.parse(tpgDataMatch[1]);
  assert.ok(Object.keys(tpgData).length >= 2_400);
  assert.equal(tpgData["14-0848"], "#EBBF57");
  assert.equal(tpgData["18-4334"], "#2E7BA8");
  assert.match(html, /Adicionar nova impressora/);
  assert.match(html, /function itemHex\(/);
  assert.match(html, /function canonicalTpgReference\(/);
  assert.match(html, /function officialTpgHexForItem\(/);
  assert.match(html, /function setActiveItemHex\(/);
  assert.match(html, /function setNewItemHexForAllPrinters\(/);
  assert.match(
    html,
    /setNewItemHexForAllPrinters\(selectedPalette, savedItem, savedIndex, hex\)/,
  );
  assert.match(html, /function serializablePrinterProfiles\(/);
  assert.match(html, /Nova impressora adicionada/);
  assert.match(html, /Somente os códigos RGB e hexadecimal poderão variar/);
  assert.match(
    html,
    /A nova cartela será criada automaticamente em todas as impressoras/,
  );
});

test("accepts a complete hexadecimal code in the RGB editor", async () => {
  const htmlUrl = new URL("../public/cartela_pantones_fabrijet.html", import.meta.url);
  const html = await readFile(htmlUrl, "utf8");

  assert.match(html, /id="hexInput"/);
  assert.match(html, /placeholder="#879DAB"/);
  assert.match(html, /pattern="#\?\[0-9A-Fa-f\]\{6\}"/);
  assert.match(html, /function parseHexInput\(/);
  assert.match(html, /hexInput\.addEventListener\("input"/);
  assert.match(html, /hexInput\.value = hex/);
  assert.match(html, /Digite um hexadecimal completo/);
});

test("protects editing and queues detailed Resend notifications", async () => {
  const [html, authRoute, notifyRoute] = await Promise.all([
    readFile(
      new URL("../public/cartela_pantones_fabrijet.html", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../app/api/edit-auth/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/notify/route.ts", import.meta.url), "utf8"),
  ]);

  assert.match(html, /fetch\("\/api\/edit-auth"/);
  assert.match(html, /fetch\("\/api\/notify"/);
  assert.match(html, /Nova cartela adicionada/);
  assert.match(html, /Nova impressora adicionada/);
  assert.match(html, /Cor adicionada/);
  assert.match(html, /Cor editada/);
  assert.match(authRoute, /HttpOnly|editSessionCookie/);
  assert.match(notifyRoute, /https:\/\/api\.resend\.com\/emails/);
  assert.match(notifyRoute, /America\/Sao_Paulo/);
  assert.match(notifyRoute, /printerName/);
  assert.match(notifyRoute, /henrique\.nascimento@alphabeto\.com/);
  assert.doesNotMatch(authRoute + notifyRoute, /alpha123/);
});

test("offers every palette as a separate editable Illustrator file", async () => {
  const htmlUrl = new URL("../public/cartela_pantones_fabrijet.html", import.meta.url);
  const html = await readFile(htmlUrl, "utf8");
  const dataMatch = html.match(
    /<script id="paletteData" type="application\/json"[^>]*>([\s\S]*?)<\/script>/,
  );

  assert.ok(dataMatch, "paletteData must be embedded");
  const palettes = JSON.parse(dataMatch[1]);
  assert.equal(palettes.length, 22);

  const slugify = (value) =>
    String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  for (const palette of palettes) {
    const filename = `${slugify(palette.title)}.ai`;
    const fileUrl = new URL(`../public/cartelas_ai/${filename}`, import.meta.url);
    const [fileInfo, fileBytes] = await Promise.all([stat(fileUrl), readFile(fileUrl)]);
    assert.ok(fileInfo.isFile(), `${filename} must be a file`);
    assert.ok(fileInfo.size > 80_000, `${filename} must contain the editable vector artwork`);
    assert.equal(fileBytes.subarray(0, 8).toString("ascii"), "%PDF-1.3");
  }
});

test("finds every sample with the same normalized color name", async () => {
  const htmlUrl = new URL("../public/cartela_pantones_fabrijet.html", import.meta.url);
  const html = await readFile(htmlUrl, "utf8");
  const dataMatch = html.match(
    /<script id="paletteData" type="application\/json"[^>]*>([\s\S]*?)<\/script>/,
  );

  assert.ok(dataMatch, "paletteData must be embedded");
  const palettes = JSON.parse(dataMatch[1]);
  const normalizeColorName = (value) =>
    String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");

  const caquiMatches = palettes.flatMap((palette) =>
    palette.items
      .filter((item) => normalizeColorName(item[0]) === normalizeColorName("CAQUI"))
      .map((item) => ({ palette: palette.title, reference: item[1] })),
  );

  assert.equal(caquiMatches.length, 4);
  assert.deepEqual(
    caquiMatches.map((match) => match.palette),
    [
      "Cartela Verão 19/20",
      "Cartela Verão 20/21",
      "Cartela Verão 26/27",
      "Cartela Inverno 20",
    ],
  );
  assert.match(html, /function renderColorNameResults\(/);
  assert.match(html, /function colorNameMatchRank\(/);
  assert.match(html, /function colorNameEditDistance\(/);
  assert.match(html, /Buscar cartela, nome da cor ou referência/);
  assert.match(html, /Buscar cor por nome ou referência/);
  assert.match(html, /Pertence à cartela/);
});

test("separates the catalog and image color identifier into main menus", async () => {
  const html = await readFile(
    new URL("../public/cartela_pantones_fabrijet.html", import.meta.url),
    "utf8",
  );

  assert.match(html, /data-app-menu="cartelas"/);
  assert.match(html, /data-app-menu="identifier"/);
  assert.match(html, /id="identifierView"/);
  assert.match(html, /id="identifierFileInput"[^>]*accept="image\/png,image\/jpeg,image\/webp,image\/gif"/);
  assert.match(html, /id="identifierColorCount"[^>]*min="4"[^>]*max="24"/);
  assert.match(html, /id="identifierZoom"[^>]*min="100"[^>]*max="800"/);
  assert.match(html, /id="identifierEyedropperButton"[^>]*aria-pressed="false"/);
  assert.match(html, /id="identifierPickMarker"/);
  assert.match(html, /\.identifier-image-preview\[hidden\][^{]*\{\s*display:\s*none\s*!important;/);
  assert.match(html, /function extractImageColors\(/);
  assert.match(html, /function rgbToLab\(/);
  assert.match(html, /function matchExtractedColors\(/);
  assert.match(html, /function renderIdentifierResults\(/);
  assert.match(html, /function renderIdentifierImageTransform\(/);
  assert.match(html, /function sampleIdentifierPixel\(/);
  assert.match(html, /function renderIdentifierPickedMatch\(/);
  assert.match(html, /id="identifierCreateFichaButton"/);
  assert.match(html, /function removeIdentifierResult\(/);
  assert.match(html, /function moveIdentifierResult\(/);
  assert.match(html, /class="identifier-position-control"/);
  assert.match(html, /Excluir esta cor/);
  assert.match(html, /function createFichaFromIdentifier\(/);
  assert.match(html, /state\.colors = identifierSelectedMatches\.map/);
  assert.match(html, /state\.imageData = imageData/);
  assert.match(html, /Cor selecionada no conta-gotas/);
  assert.match(html, /A imagem fica neste dispositivo/);
  assert.match(html, /Referência/);
  assert.match(html, /Cartela/);
  assert.match(html, /Capturada/);
});

test("lists every site color in searchable rows", async () => {
  const html = await readFile(
    new URL("../public/cartela_pantones_fabrijet.html", import.meta.url),
    "utf8",
  );
  const dataMatch = html.match(
    /<script id="paletteData" type="application\/json"[^>]*>([\s\S]*?)<\/script>/,
  );

  assert.ok(dataMatch, "paletteData must be embedded");
  const palettes = JSON.parse(dataMatch[1]);
  assert.equal(
    palettes.reduce((total, palette) => total + palette.items.length, 0),
    902,
  );
  assert.match(html, /data-app-menu="site-colors"/);
  assert.match(html, /<span>CORES WEB<\/span>/);
  assert.match(html, /id="siteColorsView"/);
  assert.match(html, /id="siteColorsSearchInput"[^>]*placeholder="Buscar nome, referência, hexadecimal ou cartela…"/);
  assert.match(html, /id="siteColorsList"[^>]*role="rowgroup"/);
  assert.match(html, /class="site-color-circle"/);
  assert.match(html, /data-site-color-copy=/);
  assert.match(html, /Nome da cor/);
  assert.match(html, /Referência/);
  assert.match(html, /Hexadecimal/);
  assert.match(html, /Cartela/);
  assert.match(html, /function siteColorSamples\(/);
  assert.match(html, /function renderSiteColors\(/);
  assert.match(html, /siteColorsSearchInput\.addEventListener\("input", renderSiteColors\)/);
  assert.match(html, /siteColorsList\.addEventListener\("click"/);
  assert.match(html, /id === "cores-web" \|\| id === "cores-do-site"/);
  assert.match(html, /#cores-web/);
});

test("opens on a searchable home screen", async () => {
  const html = await readFile(
    new URL("../public/cartela_pantones_fabrijet.html", import.meta.url),
    "utf8",
  );

  assert.match(html, /data-app-menu="home"[^>]*aria-current="page"/);
  assert.match(html, /data-app-menu="home"[\s\S]*data-app-menu="cartelas"/);
  assert.match(html, /id="homeView"/);
  assert.match(html, /id="homeLogo"/);
  assert.match(html, /id="homeSearchForm"/);
  assert.match(html, /id="homeSearchInput"[^>]*placeholder="Buscar cor, referência ou ficha…"/);
  assert.match(html, /id="homeCarouselViewport"/);
  assert.match(html, /id="homeCarouselTrack"/);
  assert.match(html, /id="homeCarouselPrevious"/);
  assert.match(html, /id="homeCarouselNext"/);
  assert.match(html, /function renderHomePaletteCarousel\(/);
  assert.match(html, /home-palette-mini-color/);
  assert.match(html, /openPalette\(palette\.id, true\)/);
  assert.match(html, /class="home-credit">Desenvolvido por : <strong>Henrique Design<\/strong>/);
  assert.match(html, /\.home-stage\s*\{[^}]*transform:\s*translateY\(-5vh\);/s);
  assert.match(html, /\.home-logo\s*\{[^}]*width:\s*clamp\(196px, 22\.4vw, 350px\);[^}]*transform:\s*translateY\(-93px\);/s);
  assert.match(html, /\.home-search-form\s*\{\s*width:\s*min\(100%, 476px\);\s*\}/s);
  assert.match(html, /\.app-menu\s*\{[^}]*position:\s*absolute;[^}]*left:\s*50%;[^}]*background:\s*transparent;[^}]*transform:\s*translate\(-50%, -50%\);/s);
  assert.match(html, /\.home-search-box\s*\{[^}]*background:\s*rgba\(255, 255, 255, \.14\);[^}]*box-shadow:\s*none;/s);
  assert.match(html, /let activeMenu = "home";/);
  assert.match(html, /function isExactFichaHomeMatch\(/);
  assert.match(html, /homeSearchForm\.addEventListener\("submit"/);
  assert.match(html, /if \(!id\) showMenu\("home", false\);/);
  assert.match(html, /id === "cartelas"\) showMenu\("cartelas", false\)/);
});

test("uses the minimalist transparent interface throughout the site", async () => {
  const html = await readFile(
    new URL("../public/cartela_pantones_fabrijet.html", import.meta.url),
    "utf8",
  );

  assert.match(html, /<body class="minimal-interface">/);
  assert.match(html, /<html lang="pt-BR" data-theme="light">/);
  assert.match(html, /<meta name="theme-color" id="themeColorMeta" content="#FFFFFF">/);
  assert.match(html, /applyTheme\("light"\);/);
  assert.match(html, /--glass-surface:\s*rgba\(255, 255, 255, \.3\);/);
  assert.match(html, /\/\* Site-wide minimalist glass surfaces \*\//);
  assert.match(html, /\.season-panel,[\s\S]*\.identifier-source-card,[\s\S]*\.ficha-library-panel,[\s\S]*\.chat-shell[\s\S]*background:\s*var\(--glass-surface-soft\);/);
  assert.match(html, /\.palette-card,[\s\S]*\.swatch-card,[\s\S]*\.ficha-library-reference-card,[\s\S]*\.chat-message-bubble[\s\S]*background:\s*var\(--glass-surface\);/);
  assert.match(html, /\.ficha-sheet,[\s\S]*\.ficha-reference-sheet-preview,[\s\S]*\.ficha-library-reference-sheet[\s\S]*background:\s*#fff;/);
});

test("navigates directly between adjacent palettes", async () => {
  const html = await readFile(
    new URL("../public/cartela_pantones_fabrijet.html", import.meta.url),
    "utf8",
  );

  assert.match(html, /id="previousPaletteButton"/);
  assert.match(html, /id="nextPaletteButton"/);
  assert.match(html, /function orderedPalettes\(/);
  assert.match(html, /function updatePaletteNavigation\(/);
  assert.match(html, /function navigatePalette\(/);
  assert.match(html, /\.palette-navigation\s*\{[^}]*position:\s*absolute;/s);
  assert.match(html, /#previousPaletteButton\s*\{\s*left:\s*0;/);
  assert.match(html, /#nextPaletteButton\s*\{\s*right:\s*0;/);
  assert.match(html, /event\.key === "ArrowLeft"/);
  assert.match(html, /event\.key === "ArrowRight"/);
});

test("creates and exports a branded A4 silk ficha from catalog colors", async () => {
  const html = await readFile(
    new URL("../public/cartela_pantones_fabrijet.html", import.meta.url),
    "utf8",
  );

  assert.match(html, /data-app-menu="ficha"/);
  assert.match(html, /data-app-menu="ficha-library"/);
  assert.match(html, /id="fichaLibraryView"/);
  assert.match(html, /id="fichaLibraryGrid"/);
  assert.match(html, /id="fichaLibraryCount"/);
  assert.match(html, /Salvar na biblioteca/);
  assert.match(html, /id="fichaView"/);
  assert.doesNotMatch(html, /class="ficha-head"/);
  assert.match(html, /class="ficha-preview-file-actions"[\s\S]*id="fichaSaveButton"[\s\S]*id="fichaPdfButton"[\s\S]*id="fichaAiButton"/);
  assert.doesNotMatch(html, /id="fichaForm"/);
  assert.doesNotMatch(html, /class="ficha-editor-panel"/);
  assert.match(html, /id="fichaImageInput"[^>]*accept="image\/png,image\/jpeg,image\/webp"/);
  assert.match(html, /id="fichaPrinterInput"/);
  assert.match(html, /id="fichaAddColorButton"/);
  assert.match(html, /class="ficha-sheet-remove-color"/);
  assert.match(html, /class="ficha-sheet-color-button"[^>]*Configurar esta cor/);
  assert.match(html, /id="fichaColorSearchDialog"/);
  assert.match(html, /id="fichaColorSearchInput"[^>]*nome ou referência/);
  assert.match(html, /id="fichaColorEditName"/);
  assert.match(html, /id="fichaColorEditReference"/);
  assert.match(html, /id="fichaColorEditHex"/);
  assert.match(html, /id="fichaColorEditComplement"/);
  assert.match(html, /id="fichaSheet"/);
  assert.match(html, /id="fichaSheetLogo"/);
  assert.match(html, /id="fichaPdfButton"/);
  assert.match(html, /id="fichaAiButton"/);
  assert.match(html, /id="fichaFitButton"/);
  assert.match(html, /id="fichaActualSizeButton"/);
  assert.match(html, /id="fichaFullscreenButton"/);
  assert.match(html, /id="fichaSheetImageBody"[^>]*role="button"/);
  assert.match(html, /data-ficha-inline-field="code"/);
  assert.match(html, /data-ficha-inline-field="designer"/);
  assert.match(html, /data-ficha-inline-field="machine"/);
  assert.match(html, /FRENTE LOCALIZADA/);
  assert.match(html, /PONTO/);
  assert.match(html, /ÂNGULO/);
  assert.match(html, /LINHAS\/CM/);
  assert.match(html, /function createExampleFichaState\(/);
  assert.match(html, /function refreshFichaColorsForPrinter\(/);
  assert.match(html, /function saveFichaDraft\(/);
  assert.match(html, /function loadFichaLibraryEntries\(/);
  assert.match(html, /function renderFichaLibrary\(/);
  assert.match(html, /function openFichaFromLibrary\(/);
  assert.match(html, /function openFichaReferenceFromLibrary\(/);
  assert.match(html, /function deleteFichaFromLibrary\(/);
  assert.match(html, /alpha-cartelas-ficha-library-v1/);
  assert.match(html, /function buildFichaSvgMarkup\(/);
  assert.match(html, /function jpegDataUrlToPdfBlob\(/);
  assert.match(html, /async function downloadFichaPdf\(/);
  assert.match(html, /async function buildFichaIllustratorBlob\(/);
  assert.match(html, /async function downloadFichaAi\(/);
  assert.match(html, /function syncFichaInlineEdit\(/);
  assert.match(html, /function finishFichaInlineEdit\(/);
  assert.match(html, /function applyFichaColorConfig\(/);
  assert.match(html, /const card = document\.createElement\("button"\)/);
  assert.match(html, /card\.addEventListener\("click", \(\) => requestEditAccess/);
  assert.match(html, /\.ficha-sheet-color-complement\s*\{[^}]*color:\s*#d12e2e;/s);
  assert.match(html, /complement:\s*String\(color\?\.complement \|\| ""\)/);
  assert.match(html, /function wrapExportText\(/);
  assert.match(html, /complementLines\.forEach\([^\n]*svg\.push\(fichaSvgText\(line,[^\n]*"#D12E2E"/);
  assert.match(html, /complementLines\.forEach\([^\n]*psText\(commands, line,[^\n]*"#D12E2E"/);
  assert.match(html, /function fichaColorSearchMatches\(/);
  assert.match(html, /function openFichaColorSearch\(/);
  assert.match(html, /querySelector\("\.ficha-sheet-color-button"\)\.addEventListener\("click"/);
  assert.match(html, /function setFichaActualSize\(/);
  assert.match(html, /function setFichaFullscreen\(/);
  assert.match(html, /id="fichaFullscreenCloseButton"/);
  assert.match(html, /fichaFullscreenCloseButton\.addEventListener\("click", showFichaReferenceOverview\)/);
  assert.match(html, /\.ficha-preview-panel\.is-fullscreen \.ficha-fullscreen-close\s*\{[^}]*position:\s*fixed;[^}]*top:\s*14px;[^}]*right:\s*14px;/s);
  assert.match(html, /if \(showFicha\) showFichaReferenceOverview\(\);/);
  assert.doesNotMatch(html, /if \(showFicha && !fichaPreviewPanel\.classList\.contains\("is-fullscreen"\)\) setFichaFullscreen\(true\);/);
  assert.match(html, /\.ficha-preview-panel\.is-fullscreen\s*\{[^}]*inset:\s*0;/s);
  assert.match(html, /\.ficha-preview-panel\.is-fullscreen\s*\{[^}]*backdrop-filter:\s*blur\(12px\);/s);
  assert.match(html, /\.ficha-preview-panel\.is-fullscreen\s*\{[^}]*grid-template-columns:\s*clamp\(158px, 13vw, 198px\) minmax\(0, 1fr\);/s);
  assert.match(html, /\.ficha-preview-panel\s*\{[^}]*grid-template-columns:\s*clamp\(162px, 11vw, 190px\) minmax\(0, 1fr\);[^}]*grid-template-rows:\s*minmax\(0, 1fr\);/s);
  assert.match(html, /\.ficha-preview-label\s*\{[^}]*grid-column:\s*1;[^}]*flex-direction:\s*column;[^}]*align-items:\s*stretch;/s);
  assert.match(html, /\.ficha-preview-toolbar\s*\{[^}]*flex-direction:\s*column;[^}]*width:\s*100%;/s);
  assert.match(html, /\.ficha-reference-overview\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*1;/s);
  assert.match(html, /id="fichaSequenceBadge"/);
  assert.match(html, /id="fichaActiveSequence"/);
  assert.match(html, /id="fichaAdjacentPreviousButton"/);
  assert.match(html, /id="fichaAdjacentNextButton"/);
  assert.match(html, /function renderFichaAdjacentPreviews\(/);
  assert.doesNotMatch(html, /body\.ficha-fullscreen-open \.topbar[^}]*display:\s*none/s);
  assert.match(html, /width:\s*210mm;/);
  assert.match(html, /height:\s*297mm;/);
  assert.match(html, /%!PS-Adobe-3\.0 EPSF-3\.0/);
  assert.match(html, /Adobe Illustrator\(R\) 8\.0/);
  assert.match(html, /fichaSheetLogo\.src = fichaLogoDataUrl/);
  assert.match(html, /DESENVOLVIDO POR HENRIQUE DESIGN/);
  assert.match(html, /#criar-ficha/);
  assert.match(html, /#biblioteca-de-fichas/);
  assert.match(html, /@page ficha\s*\{\s*size:\s*A4 portrait;/);
  assert.match(html, /body\.ficha-print-mode \.ficha-sheet/);
  assert.match(html, /\.ficha-sheet-header\s*\{[^}]*height:\s*9\.6%;[^}]*background:\s*#fff;/s);
  assert.match(html, /class="ficha-sheet-header-people"[\s\S]*id="fichaSheetDesigner"[\s\S]*id="fichaSheetPatternMaker"/);
  assert.match(html, /\.ficha-sheet-footer\s*\{[^}]*background:\s*#fff;/s);
  assert.match(html, /\.ficha-sheet-summary\s*\{[^}]*grid-template-columns:\s*repeat\(6, minmax\(0, 1fr\)\);/s);
  assert.match(html, /class="ficha-sheet-meta-left"[\s\S]*id="fichaSheetFabric"/);
  assert.match(html, /\.ficha-sheet-image\s*\{[^}]*top:\s*11\.4%;[^}]*height:\s*30\.5%;/s);
  assert.match(html, /\.ficha-sheet-image\s*\{[^}]*grid-template-rows:\s*13% minmax\(0, 1fr\) 11%;/s);
  assert.match(html, /\.ficha-sheet-image-body\s*\{[^}]*width:\s*94%;[^}]*aspect-ratio:\s*1;/s);
  assert.doesNotMatch(html, /ficha-sheet-meta-right|RESPONSÁVEIS E MATERIAL|RESPONSAVEIS E MATERIAL/);
  assert.match(html, /\.ficha-sheet-machine\s*\{[^}]*bottom:\s*6\.1%;[^}]*height:\s*13\.55%;/s);
});

test("shares catalog changes and saved fichas across computers", async () => {
  const [html, schema, stateRoute, fichaRoute, fichaFileRoute, migration, hostingSource] = await Promise.all([
    readFile(new URL("../public/cartela_pantones_fabrijet.html", import.meta.url), "utf8"),
    readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/site-state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/fichas/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/fichas/file/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0001_famous_khan.sql", import.meta.url), "utf8"),
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
  ]);
  const hosting = JSON.parse(hostingSource);

  assert.equal(hosting.d1, "DB");
  assert.equal(hosting.r2, "BUCKET");
  assert.match(schema, /shared_site_state/);
  assert.match(schema, /ficha_library/);
  assert.match(stateRoute, /hasValidEditSession/);
  assert.match(stateRoute, /ON CONFLICT\(key\) DO UPDATE/);
  assert.match(fichaRoute, /bucket\.put/);
  assert.match(fichaRoute, /displayOrder/);
  assert.match(fichaRoute, /deleted_at/);
  assert.match(fichaFileRoute, /Cache-Control/);
  assert.match(migration, /CREATE TABLE `shared_site_state`/);
  assert.match(migration, /CREATE TABLE `ficha_library`/);
  assert.match(migration, /PRAGMA optimize;/);
  assert.match(html, /function loadSharedSiteState\(/);
  assert.match(html, /function flushSharedStateSave\(/);
  assert.match(html, /fetch\("\/api\/site-state"/);
  assert.match(html, /function fetchSharedFichaLibrary\(/);
  assert.match(html, /function syncLegacyLocalFichas\(/);
  assert.match(html, /fetch\("\/api\/fichas"/);
  assert.match(html, /Ficha salva e sincronizada/);
  assert.match(html, /setInterval\(loadSharedSiteState, 15_000\)/);
  assert.match(html, /setInterval\(refreshFichaLibrary, 20_000\)/);
});

test("groups ficha combinations by reference and supports sublimation", async () => {
  const html = await readFile(
    new URL("../public/cartela_pantones_fabrijet.html", import.meta.url),
    "utf8",
  );

  assert.match(html, /id="fichaLibrarySearchInput"[^>]*aria-label="Buscar ficha por referência/);
  assert.doesNotMatch(html, /id="fichaLibrarySearchInput"[^>]*placeholder=/);
  assert.match(html, /class="ficha-preview-create-actions"[\s\S]*id="fichaNewButton"[\s\S]*id="fichaDuplicateButton"[\s\S]*id="fichaSublimationButton"/);
  assert.doesNotMatch(html, /id="fichaLibraryNewButton"|id="fichaLibraryNewSublimationButton"/);
  assert.doesNotMatch(html, /data-ficha-library-action="(?:duplicate|sublimation)"/);
  assert.match(html, /function fichaReferenceKey\(/);
  assert.match(html, /function createFichaVariant\(/);
  assert.match(html, /id="fichaReferenceOverview"/);
  assert.match(html, /id="fichaReferencePreviousButton"/);
  assert.match(html, /id="fichaReferenceNextButton"/);
  assert.match(html, /function buildFichaReferenceItems\(/);
  assert.match(html, /function renderFichaReferenceOverview\(/);
  assert.match(html, /function compareFichaDisplayOrder\(/);
  assert.match(html, /function reorderFichaReferenceItems\(/);
  assert.match(html, /async function persistFichaReferenceOrder\(/);
  assert.match(html, /displayOrder:\s*index \+ 1/);
  assert.match(html, /fichaReferenceTrack\.addEventListener\("dragstart"/);
  assert.match(html, /fichaReferenceTrack\.addEventListener\("dragover"/);
  assert.match(html, /fichaReferenceTrack\.addEventListener\("drop"/);
  assert.match(html, /class="ficha-reference-card-hit" type="button" draggable="\$\{draggable\}"/);
  assert.match(html, /Segure e arraste para mudar a ordem/);
  assert.match(html, /function mountFichaReferenceSheetPreviews\(/);
  assert.match(html, /fichaSheet\.cloneNode\(true\)/);
  assert.match(html, /clone\.querySelectorAll\("\[id\]"\)/);
  assert.match(html, /class="ficha-reference-sheet-preview"/);
  assert.match(html, /class="ficha-reference-delete"[^>]*data-ficha-reference-delete=/);
  assert.match(html, /function showFichaReferenceOverview\(/);
  assert.match(html, /function selectFichaReferenceItem\(/);
  assert.match(html, /async function deleteFichaReferenceItem\(/);
  assert.match(html, /async function createFichaVariant\(/);
  assert.match(html, /await saveFichaDraft\(\{ silent: true \}\)/);
  assert.match(html, /\.ficha-reference-track\s*\{[^}]*display:\s*flex;[^}]*gap:\s*18px;/s);
  assert.match(html, /\.ficha-reference-track\s*\{[^}]*align-items:\s*center;[^}]*padding:\s*6px 62px 8px;/s);
  assert.match(html, /\.ficha-reference-card\s*\{[^}]*flex:\s*0 0 max\(340px,\s*calc\(\(100vh - 124px\) \* 210 \/ 297\)\);/s);
  assert.match(html, /\.ficha-reference-card\s*\{[^}]*padding:\s*5px;/s);
  assert.match(html, /\.ficha-reference-card\s*\{\s*flex-basis:\s*min\(calc\(100vw - 132px\),/s);
  assert.match(html, /\.ficha-reference-card\.is-active\s*\{[^}]*border-color:\s*var\(--line\);/s);
  assert.doesNotMatch(html, /\.ficha-reference-card\.is-active\s*\{[^}]*border-color:\s*(?:#ff8300|rgba\(255,\s*131,\s*0)/s);
  assert.match(html, /\.ficha-reference-sheet-preview > \.ficha-sheet\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;/s);
  assert.doesNotMatch(html, /ficha-reference-card-copy/);
  assert.doesNotMatch(html, /Clique para ampliar e editar/);
  assert.match(html, /\.ficha-reference-nav\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;/s);
  assert.match(html, /\.ficha-preview-panel\.is-fullscreen \.ficha-reference-nav\.previous\s*\{[^}]*left:\s*calc\(clamp\(158px, 13vw, 198px\) \+ 18px\);/s);
  assert.match(html, /\.ficha-preview-panel\.is-fullscreen \.ficha-reference-nav\.next\s*\{[^}]*right:\s*18px;/s);
  assert.match(html, /class="ficha-reference-number"/);
  assert.match(html, /\.palette-nav-button\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;/s);
  assert.match(html, /stroke-width="1\.7"[^>]*><path d="m15 18-6-6 6-6"/);
  assert.doesNotMatch(html, /ficha-reference-mini-sheet/);
  assert.match(html, /function fichaLibraryReferenceCardMarkup\(/);
  assert.match(html, /data-ficha-library-reference=/);
  assert.match(html, /fichaLibraryGrid\.innerHTML = \[\.\.\.groups\.values\(\)\]\.map\(fichaLibraryReferenceCardMarkup\)/);
  assert.doesNotMatch(html, /data-ficha-library-action=/);
  assert.match(html, /type:\s*isSublimation \? "sublimation" : "silk"/);
  assert.match(html, /id="fichaSublimationPantoneToggle"/);
  assert.match(html, /id="fichaGalleryImageInput"[^>]*multiple/);
  assert.match(html, /function renderFichaSublimationImages\(/);
  assert.match(html, /function loadFichaGalleryImages\(/);
  assert.match(html, /function buildSublimationSvgMarkup\(/);
  assert.match(html, /function buildSublimationIllustratorBlob\(/);
  assert.match(html, /\.ficha-sheet-image-body\s*\{[^}]*aspect-ratio:\s*1;/s);
  assert.match(html, /id="identifierNewImageButton"/);
  assert.match(html, /function clearIdentifierImage\(/);
});

test("provides the shared internal chat with profiles, alerts, emojis and files", async () => {
  const [html, hostingSource, schema, profileRoute, messagesRoute, uploadRoute, fileRoute, migration] = await Promise.all([
    readFile(new URL("../public/cartela_pantones_fabrijet.html", import.meta.url), "utf8"),
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
    readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/chat/profile/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/chat/messages/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/chat/upload/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/chat/file/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0000_last_chamber.sql", import.meta.url), "utf8"),
  ]);
  const hosting = JSON.parse(hostingSource);

  assert.equal(hosting.d1, "DB");
  assert.equal(hosting.r2, "BUCKET");
  assert.match(html, /data-app-menu="chat"/);
  assert.match(html, /id="chatNotificationButton"/);
  assert.match(html, /id="chatNotificationBadge"/);
  assert.match(html, /id="chatMiniButton"/);
  assert.match(html, /id="chatMiniStatus"/);
  assert.match(html, /id="chatMiniBadge"/);
  assert.match(html, /id="chatCompactExpandButton"/);
  assert.match(html, /id="chatCompactCloseButton"/);
  assert.match(html, /\.chat-mini-button\s*\{[^}]*position:\s*fixed;[^}]*right:\s*18px;[^}]*bottom:\s*0;/s);
  assert.match(html, /\.chat-view\.is-compact\s*\{[^}]*position:\s*fixed;[^}]*width:\s*min\(390px, calc\(100vw - 24px\)\);/s);
  assert.match(html, /chatMiniButton\.hidden = showChat;/);
  assert.match(html, /let chatCompactOpen = false;/);
  assert.match(html, /function openCompactChat\(\)/);
  assert.match(html, /function closeCompactChat\(/);
  assert.match(html, /function openFullChatFromCompact\(\)/);
  assert.match(html, /chatMiniButton\.addEventListener\("click", openCompactChat\)/);
  assert.match(html, /chatCompactCloseButton\.addEventListener\("click", \(\) => closeCompactChat\(\)\)/);
  assert.match(html, /chatMiniBadge\.textContent = chatUnreadCount > 99 \? "99\+" : String\(chatUnreadCount\)/);
  assert.match(html, /id="chatView"/);
  assert.match(html, /id="chatProfileNameInput"/);
  assert.match(html, /id="chatProfileSectorInput"/);
  assert.match(html, /id="chatAvatarInput"[^>]*accept="image\/jpeg,image\/png,image\/webp,image\/gif"/);
  assert.match(html, /id="chatFileInput"[^>]*multiple/);
  assert.match(html, /id="chatEmojiGrid"/);
  assert.match(html, /chatMessageInput\.addEventListener\("paste"/);
  assert.match(html, /chatComposerForm\.addEventListener\("drop"/);
  assert.match(html, /setInterval\(\(\) => fetchChatMessages\(false\), 5_000\)/);
  assert.match(html, /#chat-interno/);
  assert.match(schema, /chat_profiles/);
  assert.match(schema, /chat_messages/);
  assert.match(schema, /chat_attachments/);
  assert.match(profileRoute, /verifyChatProfile/);
  assert.match(profileRoute, /x-chat-profile-token/);
  assert.match(messagesRoute, /LIMIT 100/);
  assert.match(messagesRoute, /x-chat-profile-id/);
  assert.match(messagesRoute, /verifyChatProfile/);
  assert.match(messagesRoute, /attachmentKeys/);
  assert.match(uploadRoute, /bucket\.put/);
  assert.match(uploadRoute, /10 \* 1024 \* 1024/);
  assert.match(fileRoute, /X-Content-Type-Options/);
  assert.match(migration, /CREATE TABLE `chat_profiles`/);
  assert.match(migration, /PRAGMA optimize;/);
});
