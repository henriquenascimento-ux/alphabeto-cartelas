import { parseFluxoFicha, fluxoSizes, type FluxoFicha } from './fluxoFicha';
import type { jsPDF as PdfDocument } from 'jspdf';
import { addPdfSansFonts } from './pdfSansFonts';

const MARGIN = 21;
const WIDTH = 553.28;
const BOTTOM = 819;
type Cell = { label?: string; value: string; width: number; green?: boolean; stacked?: boolean };
function base64(bytes: Uint8Array): string {
  let encoded = '';
  for (let i = 0; i < bytes.length; i += 8192) encoded += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(encoded);
}
async function imageData(src: string): Promise<Uint8Array> {
  const response = await fetch(src);
  if (!response.ok) throw new Error('Uma imagem da ficha está indisponível. Importe-a novamente.');
  return new Uint8Array(await response.arrayBuffer());
}
export async function fluxoPortableProject(project: FluxoFicha): Promise<FluxoFicha> {
  const ready = parseFluxoFicha(project);
  const seen = new Map<string, string>();
  const portable = async (src: string | null) => {
    if (!src || src.startsWith('data:')) return src;
    if (seen.has(src)) return seen.get(src)!;
    const bytes = await imageData(src);
    const type = bytes[0] === 137 ? 'png' : bytes[0] === 255 ? 'jpeg' : 'webp';
    const data = `data:image/${type};base64,${base64(bytes)}`; seen.set(src, data); return data;
  };
  ready.drawings.front = await portable(ready.drawings.front);
  ready.drawings.back = await portable(ready.drawings.back);
  for (const photo of ready.photos) photo.src = await portable(photo.src);
  return ready;
}
export function fluxoMeasurementSizes(project: FluxoFicha): string[] {
  return [...new Set([...fluxoSizes(project.fields.sizes), ...project.measurements.flatMap(row => Object.keys(row.values))])];
}

export async function createFluxoPdf(input: FluxoFicha, date = new Date()): Promise<Blob> {
  const project = parseFluxoFicha(input); const f = project.fields;
  const { jsPDF } = await import('jspdf');
  const doc: PdfDocument = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', compress: true });
  const [logo] = await Promise.all([imageData('/assets/fluxo-ficha/logo.png'), addPdfSansFonts(doc, 'FluxoFicha')]);
  doc.setProperties({ title: `Ficha Estilo — ${f.reference || 'Sem referência'}`, subject: f.description, author: 'ALPHABETO' });
  let y = 61;
  const font = (size = 7.8, bold = false) => { doc.setFont('FluxoFicha', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(15, 15, 15); };
  const lines = (value: string, width: number, size = 7.8, bold = false): string[] => {
    font(size, bold); return doc.splitTextToSize(value || ' ', Math.max(6, width)) as string[];
  };
  const border = (x: number, top: number, w: number, h: number, light = false) => {
    doc.setDrawColor(light ? 190 : 35); doc.setLineWidth(light ? .35 : .5); doc.rect(x, top, w, h);
  };
  const header = () => {
    doc.addImage(logo, 'PNG', 22, 30, 84.8, 20);
    const heading = lines(`Ficha: 1-Ficha Estilo - ${f.reference || 'Sem referência'}`, 330, 8);
    font(8); doc.text(heading, 297.64, 43 - (heading.length - 1) * 9, { align: 'center', lineHeightFactor: 9 / 8 });
    font(6.2); doc.text(date.toLocaleDateString('pt-BR'), 574, 22, { align: 'right' });
    doc.text(date.toLocaleTimeString('pt-BR', { hour12: false }), 574, 30, { align: 'right' });
    y = 61;
  };
  const newPage = (title?: string) => {
    doc.addPage(); header();
    if (title) { font(9, true); doc.text(title, MARGIN, y + 9); y += 19; }
  };
  const ensure = (height: number, title?: string) => { if (y + height > BOTTOM) newPage(title); };
  const row = (cells: Cell[], minHeight = 12, onContinue?: () => void, pageTop = 61) => {
    const wrapped = cells.map(cell => lines(`${cell.stacked ? '' : cell.label ? cell.label + ' ' : ''}${cell.value}`, cell.width - 5));
    const padding = cells.some(cell => cell.stacked && cell.label) ? 14 : 3;
    const total = Math.max(...wrapped.map(text => text.length));
    const height = Math.max(minHeight, total * 8.6 + padding);
    if (y + height > BOTTOM && height <= BOTTOM - pageTop) { newPage(); onContinue?.(); }
    let index = 0;
    while (index < total) {
      if (BOTTOM - y < Math.max(minHeight, padding + 8.6)) { newPage(); onContinue?.(); }
      const capacity = Math.max(1, Math.floor((BOTTOM - y - padding) / 8.6));
      const count = Math.min(capacity, total - index);
      const partHeight = Math.max(Math.min(minHeight, BOTTOM - y), count * 8.6 + padding);
      let x = MARGIN;
      cells.forEach((cell, i) => {
        const part = wrapped[i].slice(index, index + count);
        if (cell.green) { doc.setFillColor(0, 255, 0); doc.rect(x, y, cell.width, partHeight, 'F'); }
        border(x, y, cell.width, partHeight);
        if (part.length && cell.stacked && cell.label) {
          font(7.8, true); doc.text(cell.label, x + 2.5, y + 8.2); font(); doc.text(part, x + 2.5, y + 19, { lineHeightFactor: 8.6 / 7.8 });
        } else if (part.length && !index && cell.label && part[0].startsWith(cell.label)) {
          font(7.8, true); doc.text(cell.label, x + 2.5, y + 8.2); const offset = doc.getTextWidth(cell.label + ' ');
          font(); doc.text(part[0].slice(cell.label.length).trimStart(), x + 2.5 + offset, y + 8.2);
          if (part.length > 1) doc.text(part.slice(1), x + 2.5, y + 16.8, { lineHeightFactor: 8.6 / 7.8 });
        } else if (part.length) { font(); doc.text(part, x + 2.5, y + 8.2, { lineHeightFactor: 8.6 / 7.8 }); }
        x += cell.width;
      });
      y += partHeight; index += count;
      if (index < total) { newPage(); onContinue?.(); }
    }
  };
  const drawImage = async (src: string | null, x: number, top: number, w: number, h: number) => {
    if (!src) return;
    const bytes = await imageData(src); const image = doc.getImageProperties(bytes);
    const scale = Math.min(w / image.width, h / image.height); const dw = image.width * scale; const dh = image.height * scale;
    doc.addImage(bytes, image.fileType, x + (w - dw) / 2, top + (h - dh) / 2, dw, dh);
  };
  const textBox = (title: string, value: string) => {
    const content = lines(value, WIDTH - 6, 7.8); let index = 0;
    do {
      ensure(38, `${title} — continuação`);
      const capacity = Math.max(1, Math.floor((BOTTOM - y - 15) / 8.8));
      const part = content.slice(index, index + capacity); const height = part.length * 8.8 + 14;
      border(MARGIN, y, WIDTH, height); font(7.8, true); doc.text(index ? `${title} (continuação)` : title, MARGIN + 3, y + 8.5);
      font(); doc.text(part, MARGIN + 3, y + 18, { lineHeightFactor: 8.8 / 7.8 });
      y += height + 15; index += part.length;
      if (index < content.length) newPage();
    } while (index < content.length);
  };
  const table = (title: string, headers: string[], rows: string[][], widths: number[]) => {
    if (!rows.length) return;
    ensure(50, title); font(9, true); doc.text(title, MARGIN, y + 9); y += 16;
    const head = () => row(headers.map((value, i) => ({ value, width: widths[i] })), 15);
    const continuedBodyTop = 61 + 19 + Math.max(15, ...headers.map((value, i) => lines(value, widths[i] - 5).length * 8.6 + 3));
    head();
    for (const values of rows) {
      row(values.map((value, i) => ({ value, width: widths[i] })), 14, () => { font(9, true); doc.text(`${title} — continuação`, MARGIN, y + 9); y += 19; head(); }, continuedBodyTop);
    }
    y += 14;
  };
  const classification = () => {
    y += 8;
    row([
      { label: 'Tema:', value: f.theme, width: WIDTH * .26 },
      { label: 'Cores de Fundo 1:', value: f.backgroundColor1, width: WIDTH * .25 },
      { label: 'Cores de Fundo 2:', value: f.backgroundColor2, width: WIDTH * .25 },
      { label: 'Categoria:', value: f.category, width: WIDTH * .24 },
    ]);
  };

  header();
  row([{ label: 'Seção:', value: f.section, width: WIDTH }]);
  row([{ label: 'Grade:', value: f.grade, width: 186 }, { label: 'Tamanho:', value: f.sizes, width: 178, green: true }, { label: 'Coleção:', value: f.collection, width: WIDTH - 364 }]);
  row([
    { label: 'Preço Sugerido:', value: f.suggestedPrice, width: 112, stacked: true },
    { label: 'Preço Pré Custo:', value: f.preCostPrice, width: 112, stacked: true },
    { label: 'Preço Final:', value: f.finalPrice, width: 112, stacked: true },
    { label: 'Coordenado:', value: f.coordinate, width: 126, stacked: true },
    { label: 'Mapa:', value: f.map, width: WIDTH - 462, stacked: true },
  ], 30);
  row([{ value: '', width: WIDTH - 150 }, { label: 'Referência:', value: f.reference, width: 150 }]);
  row([{ value: '', width: WIDTH - 150 }, { label: 'Referência relacionada:', value: f.relatedReference, width: 150 }]);
  row([{ label: 'Descrição do Modelo:', value: f.description, width: WIDTH }]); y += 8;
  row([{ label: 'Tecido:', value: f.fabric, width: WIDTH }]); y += 8;
  const partWidth = (WIDTH - 100) / project.colorParts.length;
  row([{ value: 'Cores', width: 58 }, { value: 'Qtd', width: 42 }, ...project.colorParts.map(value => ({ value, width: partWidth }))]);
  for (const color of project.colors) row([{ value: color.color, width: 58 }, { value: color.quantity, width: 42 }, ...color.values.map(value => ({ value, width: partWidth }))]);
  row([
    { label: 'Estilista:', value: f.stylist, width: WIDTH / 4 }, { label: 'Desenhista:', value: f.designer, width: WIDTH / 4 },
    { label: 'Modelista:', value: f.patternMaker, width: WIDTH / 4 }, { label: 'Pilotista:', value: f.pilotMaker, width: WIDTH / 4 },
  ]);
  const drawingHeight = 350; ensure(drawingHeight + 8, 'Desenho técnico');
  border(MARGIN, y, WIDTH, drawingHeight, true);
  if (project.drawings.layout === 'two') {
    doc.setDrawColor(190); doc.line(MARGIN + WIDTH / 2, y, MARGIN + WIDTH / 2, y + drawingHeight);
    await drawImage(project.drawings.front, MARGIN + 1, y + 1, WIDTH / 2 - 2, drawingHeight - 2);
    await drawImage(project.drawings.back, MARGIN + WIDTH / 2 + 1, y + 1, WIDTH / 2 - 2, drawingHeight - 2);
  } else await drawImage(project.drawings.front, MARGIN + 1, y + 1, WIDTH - 2, drawingHeight - 2);
  y += drawingHeight + 8;
  textBox('Descrição/Aviamento:', f.construction);
  textBox('Desenho:', f.artwork);
  const photos = project.photos.filter(photo => photo.src || photo.caption);
  for (let start = 0; start < photos.length; start += 4) {
    newPage(); const group = photos.slice(start, start + 4); const count = Math.ceil(group.length / 2);
    for (let r = 0; r < count; r++) {
      const pair = group.slice(r * 2, r * 2 + 2);
      const captionLines = pair.map(photo => lines(photo.caption, WIDTH / 2 - 6, 7.5));
      const totalLines = Math.max(...captionLines.map(text => text.length));
      const fullCaptionHeight = Math.max(12, totalLines * 8.3 + 4);
      ensure(350 + Math.min(120, fullCaptionHeight) + 3);
      const imageHeight = 350;
      const firstCapacity = Math.max(1, Math.floor((BOTTOM - y - imageHeight - 4) / 8.3));
      const firstCount = Math.min(firstCapacity, totalLines);
      const captionHeight = Math.max(12, firstCount * 8.3 + 4);
      for (let col = 0; col < 2; col++) {
        const x = MARGIN + col * WIDTH / 2; border(x, y, WIDTH / 2, imageHeight, true);
        if (pair[col]) await drawImage(pair[col].src, x + 1, y + 1, WIDTH / 2 - 2, imageHeight - 2);
        border(x, y + imageHeight, WIDTH / 2, captionHeight);
        if (pair[col]) { font(7.5); doc.text(captionLines[col].slice(0, firstCount), x + 3, y + imageHeight + 8, { lineHeightFactor: 8.3 / 7.5 }); }
      }
      y += imageHeight + captionHeight + 3;
      for (let offset = firstCount; offset < totalLines;) {
        newPage(`Legendas das fotos ${start + r * 2 + 1} e ${start + r * 2 + 2} — continuação`);
        const capacity = Math.max(1, Math.floor((BOTTOM - y - 4) / 8.3));
        const take = Math.min(capacity, totalLines - offset); const height = take * 8.3 + 4;
        pair.forEach((_, col) => {
          const x = MARGIN + col * WIDTH / 2; border(x, y, WIDTH / 2, height); font(7.5);
          const part = captionLines[col].slice(offset, offset + take);
          if (part.length) doc.text(part, x + 3, y + 8, { lineHeightFactor: 8.3 / 7.5 });
        });
        y += height + 3; offset += take;
      }
    }
  }
  classification();
  if (project.materials.length || project.measurements.length || project.productionNotes) {
    newPage('Materiais e medidas');
    table('Materiais e aviamentos', ['Item', 'Código', 'Cor', 'Qtd', 'Unid.', 'Aplicação'], project.materials.map(row => [row.item, row.code, row.color, row.quantity, row.unit, row.placement]), [155, 74, 77, 42, 42, WIDTH - 390]);
    const sizes = fluxoMeasurementSizes(project);
    table('Tabela de medidas (cm)', ['Ponto de medida', 'Tolerância', ...sizes], project.measurements.map(row => [row.point, row.tolerance, ...sizes.map(size => row.values[size] ?? '')]), [122, 54, ...sizes.map(() => (WIDTH - 176) / sizes.length)]);
    if (project.productionNotes) textBox('Observações de produção:', project.productionNotes);
  }
  for (let i = 1; i <= doc.getNumberOfPages(); i++) { doc.setPage(i); font(6.2); doc.text(`Página ${i}`, 574, 38, { align: 'right' }); }
  return doc.output('blob');
}
