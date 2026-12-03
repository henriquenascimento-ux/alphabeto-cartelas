/* A4 layout shared with the Site's exportUtils.ts (measurements in millimetres). */
var ALPHA_MM = 2.834667, ALPHA_PAGE_H = 841.89;
function alphaBox(doc, x, y, w, h, fill, stroke) {
  return alphaDrawRect(doc, x * ALPHA_MM, ALPHA_PAGE_H - y * ALPHA_MM,
    w * ALPHA_MM, h * ALPHA_MM, fill, stroke);
}
function alphaLabel(doc, value, x, y, size, color, align, limit) {
  var content = String(value == null ? '' : value).replace(/[\r\n]+/g, ' ');
  if (limit && content.length > limit) content = content.substr(0, limit - 1) + '…';
  var frame = alphaText(doc, content, x * ALPHA_MM, ALPHA_PAGE_H - y * ALPHA_MM,
    size || 7, true, color || '#18181B');
  if (align === 'right') frame.position = [x * ALPHA_MM - frame.width, frame.position[1]];
  if (align === 'center') frame.position = [x * ALPHA_MM - frame.width / 2, frame.position[1]];
  return frame;
}
function alphaSmall(doc, title, x, y) { alphaLabel(doc, title, x, y, 6.5, '#A1A1AA'); }
function alphaCard(doc, x, y, w, h, shaded) {
  return alphaBox(doc, x, y, w, h, shaded ? '#F9FAFB' : '#FFFFFF', '#E4E4E7');
}
function alphaPlaceArtwork(doc, artwork, x, y, w, h, name) {
  var count = 0, group = null;
  if (artwork.length) {
    group = doc.groupItems.add(); group.name = name;
    for (var i = 0; i < artwork.length; i++) {
      try { artwork[i].duplicate(group, ElementPlacement.PLACEATEND); count++; } catch (ignored) {}
    }
    if (count && group.width > 0 && group.height > 0) {
      var width = w * ALPHA_MM, height = h * ALPHA_MM;
      var scale = Math.min(width / group.width, height / group.height, 1) * 100;
      group.resize(scale, scale);
      group.position = [x * ALPHA_MM + (width - group.width) / 2,
        ALPHA_PAGE_H - y * ALPHA_MM - (height - group.height) / 2];
    } else { try { group.remove(); } catch (ignored2) {} }
  }
  return count;
}
function alphaLogo(doc, path) {
  var files = [path || '', String(path || '').replace(/\.svg$/i, '.png')];
  for (var i = 0; i < files.length; i++) {
    if (!files[i]) continue;
    var logo = null;
    try {
      var f = new File(files[i]); if (!f.exists) continue;
      logo = doc.placedItems.add(); logo.file = f;
      var ratio = logo.height / logo.width;
      logo.width = 34 * ALPHA_MM; logo.height = logo.width * ratio;
      logo.position = [10 * ALPHA_MM, ALPHA_PAGE_H - 12 * ALPHA_MM];
      logo.embed(); return;
    } catch (ignored) { if (logo) try { logo.remove(); } catch (ignored2) {} }
  }
  alphaLabel(doc, 'alphabeto', 10, 20, 16, '#FF8300');
}
function alphaColorRow(doc, color, index, x, y, width, rowH, compact) {
  var number = String(color.tela == null ? index + 1 : color.tela);
  if (number.length === 1) number = '0' + number;
  alphaLabel(doc, number, x, y + rowH * .56, 7, '#A1A1AA');
  var sw = Math.max(6, rowH - 2.4);
  alphaBox(doc, x + 7, y + 1.2, sw, sw, color.hex, '#000000');
  var textX = x + 9.5 + sw;
  alphaLabel(doc, color.name || 'Cor não definida', textX, y + rowH * .43,
    compact ? 7 : 8, '#18181B', null, compact ? 18 : 35);
  alphaLabel(doc, (color.reference || 'Sem referência') +
    (color.paletteTitle ? ' · ' + color.paletteTitle : ''), textX, y + rowH * .79,
    compact ? 6.3 : 7.2, '#1E3A8A', null, compact ? 24 : 48);
  if (!compact && color.complement)
    alphaLabel(doc, color.complement.toUpperCase(), x + width - 25, y + rowH * .42,
      5.5, '#D12E2E', 'right', 24);
  alphaLabel(doc, color.hex.toUpperCase(), x + width - 2, y + rowH * .57,
    compact ? 6.4 : 7, '#FF8300', 'right');
  alphaBox(doc, x, y + rowH - .15, width, .15, '#F4F4F5', null);
}
function alphaSilkLayout(doc, ficha, artwork) {
  var left = 10, right = 136, top = 32;
  alphaCard(doc, left, top, 122, 18);
  alphaSmall(doc, 'IDENTIFICAÇÃO DO PRODUTO', 14, 37);
  alphaLabel(doc, ficha.code || 'CÓDIGO', 14, 45, 15, '#18181B', null, 27);
  alphaCard(doc, 56, 34, 22, 14, true);
  alphaSmall(doc, 'TECIDO', 58, 40);
  alphaLabel(doc, ficha.fabric || '—', 58, 44.5, 6.5, '#27272A', null, 17);

  alphaCard(doc, left, 52.5, 122, 28);
  alphaSmall(doc, 'OBSERVAÇÕES:', 14, 57.5);
  var notes = String(ficha.observations || '').split(/[\r\n]+/);
  for (var n = 0; n < Math.min(notes.length, 4); n++)
    alphaLabel(doc, notes[n], 14, 63 + n * 4, 7, '#27272A', null, 110);
  alphaCard(doc, left, 84, 50, 13, true);
  alphaSmall(doc, 'FUNDO', 12, 88);
  alphaLabel(doc, ficha.background || '—', 12, 92.5, 7, '#27272A', null, 35);

  alphaCard(doc, left, 100, 122, 179);
  alphaLabel(doc, 'CORES DA ESTAMPA', 14, 106, 8, '#18181B');
  alphaBox(doc, 106, 102.5, 22, 4.5, '#FFF7ED', '#FED7AA');
  alphaLabel(doc, 'Cores Reais', 117, 105.7, 5.5, '#EA580C', 'center');
  alphaBox(doc, 12, 108.5, 118, .2, '#F4F4F5', null);
  var rowH = Math.min(16.5, 167 / Math.max(ficha.colors.length, 10));
  for (var c = 0; c < ficha.colors.length; c++)
    alphaColorRow(doc, ficha.colors[c], c, 14, 109.5 + c * rowH, 114, rowH, false);

  var cards = [{ title: 'ARTE / PEÇA', y: 32, name: 'ALPHA_ARTWORK' },
    { title: 'CLOSE ESTAMPA', y: 131.5, name: 'ALPHA_CLOSEUP' }];
  var copied = 0;
  for (var k = 0; k < cards.length; k++) {
    var card = cards[k];
    alphaCard(doc, right, card.y, 64, 96);
    alphaLabel(doc, card.title, 140, card.y + 6, 8, '#18181B');
    alphaLabel(doc, ficha.placement || 'FRENTE', 196, card.y + 6, 6.5,
      '#FF8300', 'right', 20);
    alphaCard(doc, 139, card.y + 8.5, 58, 79, true);
    var placed = alphaPlaceArtwork(doc, artwork, 140, card.y + 9.5, 56, 77, card.name);
    if (k === 0) copied = placed;
    if (!placed) alphaLabel(doc, k === 0 ? 'Arte / Peça da Estampa' : 'Close da Estampa',
      168, card.y + 48, 7, '#A1A1AA', 'center');
    alphaLabel(doc, ficha.grade || '2-4-6-8-10-12', 168, card.y + 93, 8,
      '#18181B', 'center', 28);
  }
  alphaCard(doc, right, 231, 64, 48, true);
  alphaSmall(doc, 'PRODUÇÃO', 140, 236);
  alphaLabel(doc, ficha.machine || ficha.supplier || 'Silemar', 140, 243, 12,
    '#0F172A', null, 24);
  var specs = [{ label: 'PONTO', value: ficha.point || 'Redondo' },
    { label: 'ÂNGULO', value: ficha.angle || '67,5' },
    { label: 'LINHAS/CM', value: ficha.lines || '19,5' }];
  for (var s = 0; s < specs.length; s++) {
    alphaSmall(doc, specs[s].label, 140, 251 + s * 8);
    alphaLabel(doc, specs[s].value, 196, 251 + s * 8, 8, '#27272A', 'right');
  }
  return copied;
}
function alphaSublimationLayout(doc, ficha, artwork) {
  alphaCard(doc, 10, 32, 190, 31);
  alphaSmall(doc, 'REFERÊNCIA / ITEM', 14, 37.5);
  alphaLabel(doc, (ficha.code || '65356') + ' / ' + (ficha.jobLine || '7C Abril'),
    14, 46, 15, '#18181B', null, 45);
  alphaSmall(doc, 'DESENHISTA', 143, 37.5);
  alphaLabel(doc, ficha.designer || '—', 143, 45, 9, '#27272A', null, 20);
  alphaBox(doc, 14, 49, 182, .2, '#F4F4F5', null);
  alphaSmall(doc, 'TECIDO', 14, 54);
  alphaLabel(doc, ficha.fabric || '—', 14, 60, 9, '#27272A', null, 75);

  alphaCard(doc, 10, 66.5, 190, 115);
  alphaLabel(doc, 'FOTOS DA ESTAMPA', 14, 72.5, 9, '#18181B');
  alphaBox(doc, 168, 69, 28, 4.5, '#FF8300', null);
  alphaLabel(doc, 'Pantones incluídos', 182, 72.2, 6.5, '#FFFFFF', 'center');
  alphaCard(doc, 13, 75.5, 184, 102, true);
  var copied = alphaPlaceArtwork(doc, artwork, 14, 76.5, 182, 100, 'ALPHA_ARTWORK');
  if (!copied) alphaLabel(doc, 'ADICIONAR FOTO DA ESTAMPA', 105, 128, 10,
    '#A1A1AA', 'center');

  alphaCard(doc, 10, 185, 190, 94);
  alphaLabel(doc, 'CORES DA ESTAMPA', 14, 191, 9, '#18181B');
  alphaBox(doc, 168, 187.5, 28, 4.5, '#FFF7ED', '#FED7AA');
  alphaLabel(doc, 'Mimaki TS300', 182, 190.7, 6.5, '#EA580C', 'center');
  alphaBox(doc, 12, 193.5, 186, .2, '#F4F4F5', null);
  var rows = Math.max(1, Math.ceil(ficha.colors.length / 2));
  var rowH = Math.min(14, Math.max(8, 82 / rows));
  for (var i = 0; i < ficha.colors.length; i++) {
    var col = i % 2, row = Math.floor(i / 2), x = col ? 109 : 14;
    alphaColorRow(doc, ficha.colors[i], i, x, 194.5 + row * rowH, 87, rowH, true);
  }
  return copied;
}
function alphaCreateFicha(encoded) {
  try {
    var ficha = AlphaJSON.parse(decodeURIComponent(encoded));
    if (!ficha.code) return AlphaJSON.stringify({ error: 'Informe a referência da ficha.' });
    if (!ficha.colors || !ficha.colors.length || ficha.colors.length > 14)
      throw Error('A ficha precisa de 1 a 14 cores.');
    for (var i = 0; i < ficha.colors.length; i++)
      if (!/^#[0-9a-f]{6}$/i.test(ficha.colors[i].hex))
        throw Error('HEX invalido na cor ' + (i + 1));
    var source = app.documents.length ? app.activeDocument : null;
    var selected = source && source.selection ? source.selection : [], artwork = [];
    for (var a = 0; a < selected.length; a++) artwork.push(selected[a]);
    var doc = app.documents.add(DocumentColorSpace.RGB, 595.28, ALPHA_PAGE_H);
    alphaBox(doc, 0, 0, 210, 297, '#FFFFFF', null);
    alphaLogo(doc, ficha.logoPath);
    var sub = ficha.type === 'sublimation';
    if (!sub) {
      alphaSmall(doc, 'DESENHISTA', 89, 21.5);
      alphaSmall(doc, 'MODELISTA', 121, 21.5);
      alphaLabel(doc, ficha.designer || '—', 89, 25.5, 8.5, '#27272A', 'center', 22);
      alphaLabel(doc, ficha.patternMaker || '—', 121, 25.5, 8.5, '#27272A', 'center', 22);
    }
    alphaLabel(doc, sub ? 'FICHA TÉCNICA DE SUBLIMAÇÃO' : 'FICHA TÉCNICA DE SILK',
      200, 14, 7.5, '#A1A1AA', 'right');
    alphaLabel(doc, sub ? 'SUBLIMAÇÃO' : 'SILK', 200, 20.5, 18,
      '#FF8300', 'right');
    alphaBox(doc, 10, 29, 190, .9, '#FF8300', null);
    var copied = sub ? alphaSublimationLayout(doc, ficha, artwork) :
      alphaSilkLayout(doc, ficha, artwork);
    alphaBox(doc, 10, 285, 190, .3, '#E4E4E7', null);
    alphaLabel(doc, 'ALPHA CARTELAS · FICHA TÉCNICA', 10, 289, 7.5, '#A1A1AA');
    alphaLabel(doc, 'DESENVOLVIDO POR HENRIQUE DESIGN', 200, 289,
      7.5, '#FF8300', 'right');
    var warning = '';
    try { alphaStoreFicha(doc, ficha); }
    catch (metaError) { warning = ' Dados internos nao gravados: exporte o JSON junto do .ai. ' + String(metaError); }
    doc.activate();
    return AlphaJSON.stringify({ ok: true, warning: warning, selectedArtwork: copied,
      message: copied ? 'Ficha A4 criada com a arte selecionada. Salve o documento .ai.' :
        'Ficha A4 criada. Adicione sua arte à área indicada e salve o documento .ai.' });
  } catch (error) { return AlphaJSON.stringify({ error: String(error) }); }
}
