import { industrialImageSources, mapIndustrialImages, SIZE_GROUPS, printSequence, type IndustrialProject, type IndustrialGroupId } from './industrialFicha';
import { INDUSTRIAL_PRODUCTION_GROUPS, industrialChoiceState } from './industrialFichaLayout';

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;
const BASE_DPI = 150;
const BLACK = '#161616';
const RED = '#e52b2b';
const ORANGE = '#ff7a2f';
type Rect = [number, number, number, number];

let referenceFonts: Promise<void> | undefined;
function loadReferenceFonts(): Promise<void> {
  if (typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve();
  if (!referenceFonts) {
    referenceFonts = Promise.all([
      new FontFace('IndustrialFicha', 'url(/assets/pdfjs/standard_fonts/LiberationSans-Regular.ttf)', { weight: '400' }),
      new FontFace('IndustrialFicha', 'url(/assets/pdfjs/standard_fonts/LiberationSans-Bold.ttf)', { weight: '700' }),
    ].map(async font => { document.fonts.add(await font.load()); })).then(() => {});
    referenceFonts.catch(() => { referenceFonts = undefined; });
  }
  return referenceFonts;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();
export function loadIndustrialImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { imageCache.delete(src); reject(new Error('Não foi possível carregar uma imagem da ficha. Importe a imagem novamente.')); };
    img.src = src;
  });
  if (imageCache.size >= 24) imageCache.delete(imageCache.keys().next().value!);
  imageCache.set(src, pending);
  return pending;
}

function wrapped(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      if (context.measureText(line ? `${line} ${word}` : word).width > width && line) { lines.push(line); line = ''; }
      if (context.measureText(word).width > width) {
        for (const char of word) {
          if (context.measureText(line + char).width > width && line) { lines.push(line); line = ''; }
          line += char;
        }
      } else line = line ? `${line} ${word}` : word;
    }
    lines.push(line);
  }
  return lines;
}

const trimCache = new WeakMap<HTMLImageElement, Rect>();
function imageBounds(image: HTMLImageElement): Rect {
  const cached = trimCache.get(image);
  if (cached) return cached;
  const full: Rect = [0, 0, image.width, image.height];
  if (image.width * image.height > 40_000_000) return full;
  const scan = document.createElement('canvas'); scan.width = image.width; scan.height = image.height;
  const context = scan.getContext('2d', { willReadFrequently: true });
  if (!context) return full;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, image.width, image.height).data;
  let transparent = false;
  let left = image.width, top = image.height, right = -1, bottom = -1;
  let alphaLeft = image.width, alphaTop = image.height, alphaRight = -1, alphaBottom = -1;
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const i = (y * image.width + x) * 4;
    if (pixels[i + 3] < 255) transparent = true;
    if (pixels[i + 3] > 0) { alphaLeft = Math.min(alphaLeft, x); alphaTop = Math.min(alphaTop, y); alphaRight = Math.max(alphaRight, x); alphaBottom = Math.max(alphaBottom, y); }
    if (pixels[i] !== pixels[0] || pixels[i + 1] !== pixels[1] || pixels[i + 2] !== pixels[2]) {
      left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
  }
  if (transparent && alphaRight >= 0) { left = alphaLeft; top = alphaTop; right = alphaRight; bottom = alphaBottom; }
  if (right < left || bottom < top) { trimCache.set(image, full); return full; }
  const padX = Math.max(2, Math.floor((right - left + 1) * .01));
  const padY = Math.max(2, Math.floor((bottom - top + 1) * .01));
  const x = Math.max(0, left - padX); const y = Math.max(0, top - padY);
  const result: Rect = [x, y, Math.min(image.width, right + padX + 1) - x, Math.min(image.height, bottom + padY + 1) - y];
  trimCache.set(image, result);
  return result;
}

// Render the editable software sheet itself: rounded fields and six choice
// cards in two rows of three. Draw at 300 dpi rather than enlarging a screenshot.
export async function renderIndustrialPage(project: IndustrialProject, groupId: IndustrialGroupId, pageKey: string, dpi = 300): Promise<HTMLCanvasElement> {
  const group = project.groups[groupId]; const data = group.fields_by_page[pageKey];
  if (!data) throw new Error('Página de ficha inválida.');
  if (!Number.isFinite(dpi) || dpi <= 0) throw new Error('Resolução de ficha inválida.');
  const [logo] = await Promise.all([loadIndustrialImage('/assets/industrial-ficha-logo.png'), loadReferenceFonts()]);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(PAGE_WIDTH * dpi / BASE_DPI); canvas.height = Math.round(PAGE_HEIGHT * dpi / BASE_DPI);
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Não foi possível preparar a ficha.');
  c.scale(dpi / BASE_DPI, dpi / BASE_DPI);
  c.fillStyle = '#fff'; c.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT); c.imageSmoothingQuality = 'high';
  const box = (x: number, y: number, width: number, height: number, radius = 19, stroke = '#c9c9c9', fill = '#fff', lineWidth = 1.2, dashed = false) => {
    c.save(); c.beginPath(); c.roundRect(x, y, width, height, radius); c.fillStyle = fill; c.fill();
    c.strokeStyle = stroke; c.lineWidth = lineWidth; if (dashed) c.setLineDash([4, 3]); c.stroke(); c.restore();
  };
  const text = (value: string, bounds: Rect, size = 14, color = BLACK, bold = false, align: CanvasTextAlign = 'left', maxLines = 1) => {
    if (!value) return;
    const [x, y, width, height] = bounds;
    c.save(); c.font = `${bold ? '700' : '400'} ${size}px IndustrialFicha, Arial, sans-serif`;
    let lines = wrapped(c, value.toLocaleUpperCase('pt-BR'), width);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines); let last = lines[maxLines - 1].trimEnd();
      while (last && c.measureText(last + '...').width > width) last = last.slice(0, -1).trimEnd();
      lines[maxLines - 1] = last + '...';
    }
    c.textBaseline = 'alphabetic';
    const ascent = Math.ceil(c.measureText('Ág').fontBoundingBoxAscent || size * .95);
    c.beginPath(); c.rect(x, y, width, height); c.clip(); c.fillStyle = color; c.textAlign = align;
    const tx = align === 'center' ? x + width / 2 : align === 'right' ? x + width : x;
    const lineHeight = size * 1.35;
    lines.forEach((line, index) => { if (index * lineHeight + size <= height) c.fillText(line, tx, y + ascent + index * lineHeight); });
    c.restore();
  };
  const valueIn = (value: string, x: number, y: number, width: number, height: number, size = 14, color = BLACK, centered = false, maxLines = 1) => {
    box(x, y, width, height);
    text(value, [x + 12, y + (maxLines === 1 ? (height - size) / 2 : 10), width - 24, height - 10], size, color, centered, centered ? 'center' : 'left', maxLines);
  };
  const contain = async (src: string, [x, y, width, height]: Rect) => {
    const image = await loadIndustrialImage(src); const [sx, sy, sw, sh] = imageBounds(image);
    const scale = Math.min(width / sw, height / sh); const w = sw * scale; const h = sh * scale;
    c.drawImage(image, sx, sy, sw, sh, x + (width - w) / 2, y + (height - h) / 2, w, h);
  };

  box(20, 18, 1200, 1716, 28, '#191919', '#fff', 2.3);
  text('CLIENTE COD:', [44, 37, 303, 18], 14, BLACK, true);
  text('Nº DESENVOLVIMENTO', [893, 37, 303, 18], 14, BLACK, true);
  valueIn(data.client_code, 44, 57, 303, 50, 14, RED);
  valueIn(data.development_no, 893, 57, 303, 50);
  const logoWidth = 253; const logoHeight = logoWidth * logo.height / logo.width;
  c.drawImage(logo, (PAGE_WIDTH - logoWidth) / 2, 37 + (70 - logoHeight) / 2, logoWidth, logoHeight);
  text('REFERÊNCIA:', [44, 119, 325, 18], 14, BLACK, true);
  text('NOME DA ESTAMPA:', [383, 119, 813, 18], 14, BLACK, true);
  valueIn(data.reference, 44, 140, 325, 57, 20, RED, true);
  valueIn(data.description, 383, 140, 813, 57, 20, RED, true);
  const sizes = SIZE_GROUPS[groupId];
  text(pageKey === 'todos' || pageKey === 'rapport' ? `TAM ${sizes.join('-')}` : `TAM ${pageKey}`, [44, 212, 1152, 27], 20, RED, true, 'center');
  let imageY = 252;
  if (pageKey === 'rapport') { valueIn(data.rapport_label.trim() || 'RAPPORT', 44, 249, 1152, 43, 17, RED, true); imageY = 304; }
  const imageHeight = 1085 - imageY;
  box(44, imageY, 1152, imageHeight, 21, '#1a1a1a');
  const imageArea: Rect = [52, imageY + 8, 1136, imageHeight - 16];
  box(...imageArea, 19, '#c7c7c7', '#fbfbfb', 1.2, true);
  if (pageKey === 'todos') {
    const gap = 14; const rows = Math.ceil(sizes.length / 2);
    const [x, y, width, height] = imageArea;
    const leftWidth = Math.floor(width * .69); const cellWidth = (leftWidth - gap) / 2;
    const cellHeight = (height - gap * (rows - 1)) / rows;
    const cell = async (src: string | null, label: string, area: Rect, placeholder: string) => {
      const [cx, cy, cw, ch] = area;
      box(cx, cy, cw, ch, 18, '#c7c7c7', '#fbfbfb', 1.2, true);
      text(label, [cx + 8, cy + 8, cw - 16, 22], 14, '#646464', true);
      const picture: Rect = [cx + 8, cy + 34, cw - 16, ch - 42];
      if (src) await contain(src, picture);
      else text(placeholder, [picture[0] + 8, picture[1] + picture[3] / 2 - 24, picture[2] - 16, 75], 13, '#777', false, 'center', 3);
    };
    for (const [index, size] of sizes.entries()) await cell(group.sizes[size], `TAM ${size}`, [x + index % 2 * (cellWidth + gap), y + Math.floor(index / 2) * (cellHeight + gap), cellWidth, cellHeight], `TAMANHO ${size} AINDA NÃO CAPTURADO`);
    await cell(group.rapport, 'RAPPORT VIÉS', [x + leftWidth + gap, y, width - leftWidth - gap, height], 'IMPORTE O PRINT DO RAPPORT USADO NO VIÉS');
  } else {
    const src = pageKey === 'rapport' ? group.rapport : group.sizes[pageKey];
    if (src) await contain(src, [imageArea[0] + 7, imageArea[1] + 7, imageArea[2] - 14, imageArea[3] - 14]);
    else text(pageKey === 'rapport' ? 'IMPORTE O PRINT DO RAPPORT USADO PARA O VIÉS.' : `CAPTURE OU IMPORTE O ENCAIXE DO TAMANHO ${pageKey}.`, [imageArea[0] + 20, imageArea[1] + imageArea[3] / 2 - 8, imageArea[2] - 40, 30], 14, '#777', false, 'center');
  }
  text('CORES:', [44, 1100, 1152, 18], 14, BLACK, true);
  valueIn(data.colors, 44, 1123, 1152, 68, 14, BLACK, false, 2);
  text('OBSERVAÇÕES:', [44, 1205, 1152, 18], 14, BLACK, true);
  valueIn(data.observations, 44, 1228, 1152, 68, 14, BLACK, false, 2);
  text('DESENHISTA:', [44, 1329, 101, 18], 14, BLACK, true);
  valueIn(data.designer, 156, 1311, 1040, 50);

  const columnWidth = 376;
  for (const [index, choice] of INDUSTRIAL_PRODUCTION_GROUPS.entries()) {
    const x = 44 + index % 3 * (columnWidth + 12); const primary = index < 3;
    const labelY = primary ? 1375 : 1624; const y = primary ? 1397 : 1649; const height = primary ? 215 : 66;
    text(choice.label, [x, labelY, columnWidth, 20], 14, BLACK, true);
    box(x, y, columnWidth, height, 21);
    const options = choice.custom ? [...choice.options, 'OUTROS'] : choice.options;
    const { selected, complement } = industrialChoiceState(choice, data);
    const rowHeight = 24; const customHeight = 37;
    const contentHeight = options.length * rowHeight + (choice.custom ? customHeight - rowHeight : 0);
    const gap = options.length > 1 ? Math.max(3, (height - 16 - contentHeight) / (options.length - 1)) : 0;
    let rowY = y + 8;
    options.forEach((option, i) => {
      const isCustom = choice.custom && i === choice.options.length;
      const checked = selected.includes(option);
      const actualHeight = isCustom ? customHeight : rowHeight;
      const circleX = x + 22; const circleY = rowY + actualHeight / 2;
      c.beginPath();
      if (choice.custom) c.roundRect(circleX - 9, circleY - 9, 18, 18, 4);
      else c.arc(circleX, circleY, 9, 0, Math.PI * 2);
      c.fillStyle = checked ? ORANGE : '#fff'; c.fill(); c.strokeStyle = checked ? ORANGE : '#777'; c.lineWidth = 1.2; c.stroke();
      if (choice.custom && checked) {
        c.beginPath(); c.moveTo(circleX - 5, circleY); c.lineTo(circleX - 1, circleY + 4); c.lineTo(circleX + 5, circleY - 4); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
      }
      text(option, [x + 38, rowY + (actualHeight - 13) / 2, isCustom ? 58 : columnWidth - 48, 22], 13, BLACK, true);
      if (isCustom) valueIn(complement, x + 101, rowY, columnWidth - 112, customHeight, 13);
      rowY += actualHeight + gap;
    });
  }
  return canvas;
}

export async function industrialProjectWithPngImages(project: IndustrialProject): Promise<IndustrialProject> {
  const converted = new Map<string, string>();
  for (const src of new Set(industrialImageSources(project))) {
      if (src.startsWith('data:image/png;base64,')) { await loadIndustrialImage(src); converted.set(src, src); continue; }
      const image = await loadIndustrialImage(src); const canvas = document.createElement('canvas');
      canvas.width = image.width; canvas.height = image.height;
      const c = canvas.getContext('2d'); if (!c) throw new Error('Não foi possível preparar uma imagem.');
      c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); c.drawImage(image, 0, 0);
      converted.set(src, canvas.toDataURL('image/png'));
  }
  return mapIndustrialImages(project, src => converted.get(src)!);
}
export async function industrialPdf(project: IndustrialProject, group: IndustrialGroupId, currentPage?: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  if (project.imported_pdf) {
    const index = currentPage == null ? null : /^pdf-\d+$/.test(currentPage) ? Number(currentPage.slice(4)) : -1;
    if (index !== null && !project.imported_pdf.pages[index]) throw new Error('Página do PDF inválida.');
    const pages = index === null ? project.imported_pdf.pages : [project.imported_pdf.pages[index]];
    const format = ({ width, height }: (typeof pages)[number]) => ({ orientation: width > height ? 'landscape' as const : 'portrait' as const, unit: 'pt' as const, format: [width, height] });
    const pdf = new jsPDF({ ...format(pages[0]), compress: true });
    for (const [index, page] of pages.entries()) {
      if (index) pdf.addPage([page.width, page.height], format(page).orientation);
      // Load stored assets through the same image path used by editable fichas.
      const image = await loadIndustrialImage(page.image);
      const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
      const context = canvas.getContext('2d'); if (!context) throw new Error('Não foi possível preparar uma página do PDF.');
      context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0);
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, page.width, page.height, undefined, 'FAST');
      canvas.width = 0; canvas.height = 0;
    }
    pdf.setProperties({ title: project.imported_pdf.name, author: 'Alphabeto' });
    return pdf.output('blob');
  }
  const pageWidth = 210; const pageHeight = 297;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const sequence = currentPage ? [currentPage] : printSequence(group);
  const pages = new Map<string, string>();
  for (const [index, key] of sequence.entries()) {
    if (index) pdf.addPage();
    let encoded = pages.get(key);
    if (!encoded) { encoded = (await renderIndustrialPage(project, group, key)).toDataURL('image/png'); pages.set(key, encoded); }
    pdf.addImage(encoded, 'PNG', 0, 0, pageWidth, pageHeight, `${group}-${key}`, 'FAST');
  }
  pdf.setProperties({ title: `Ficha industrial ${project.groups[group].fields_by_page[SIZE_GROUPS[group][0]].reference}`, author: 'Alphabeto' });
  return pdf.output('blob');
}
