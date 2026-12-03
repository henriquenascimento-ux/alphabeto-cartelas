import { jsPDF } from 'jspdf';
import type { FichaState } from '../types';
import { hexToRgb } from './colorUtils';
import { LegacyAiDocument } from './legacyAi';
import { generateReferenceAiFilename } from './legacyAiFilename';

export { generateReferenceAiFilename } from './legacyAiFilename';

/**
 * Downloads a Blob safely to the client browser
 */
export function downloadBlob(blob: Blob, filename: string): void {
  if (!blob || blob.size === 0) {
    throw new Error('Arquivo vazio detectado. O download foi cancelado para evitar arquivos corrompidos.');
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 60000);
}

export function sanitizeFilename(text: string): string {
  return (text || 'ficha')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .toLowerCase();
}

export function generateFichaFilename(ficha: FichaState, ext: 'pdf' | 'ai'): string {
  if (ext === 'ai') return generateReferenceAiFilename(ficha.code);
  const code = sanitizeFilename(ficha.code || ficha.jobLine || 'sem_referencia');
  return `${code}_ficha.${ext}`;
}

/**
 * Helper to normalize and ensure an image is safe for jsPDF embedding
 */
async function prepareImageForPdf(sourceUrl: string): Promise<{ data: string; format: 'JPEG' | 'PNG'; width: number; height: number } | null> {
  if (!sourceUrl || typeof sourceUrl !== 'string') return null;

  let imageSource = sourceUrl;
  if (!sourceUrl.startsWith('data:image/')) {
    if (!sourceUrl.startsWith('/') && !sourceUrl.startsWith('https://') && !sourceUrl.startsWith('http://')) {
      return null;
    }
    const response = await fetch(sourceUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error('Não foi possível carregar a imagem salva da ficha.');
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) throw new Error('O arquivo salvo não é uma imagem válida.');
    imageSource = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Não foi possível preparar a imagem para exportação.'));
      reader.readAsDataURL(blob);
    });
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 800;
        canvas.height = img.naturalHeight || 800;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        // Fill white background for transparency safety
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);

        const jpegUrl = canvas.toDataURL('image/jpeg', 0.92);
        resolve({ data: jpegUrl, format: 'JPEG', width: canvas.width, height: canvas.height });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageSource;
  });
}

async function addContainedImage(doc: jsPDF | LegacyAiDocument, source: string, x: number, y: number, width: number, height: number): Promise<boolean> {
  if (doc instanceof LegacyAiDocument) {
    await doc.addContainedImage(source, x, y, width, height);
    return true;
  }
  try {
    const prepared = await prepareImageForPdf(source);
    if (!prepared) return false;
    const scale = Math.min(width / prepared.width, height / prepared.height);
    const imageWidth = prepared.width * scale;
    const imageHeight = prepared.height * scale;
    doc.addImage(prepared.data, prepared.format, x + (width - imageWidth) / 2, y + (height - imageHeight) / 2, imageWidth, imageHeight, undefined, 'FAST');
    return true;
  } catch {
    return false;
  }
}

/** The silk sheet uses the same dimensions in PDF and Illustrator exports. */
async function drawSilkBody(doc: jsPDF | LegacyAiDocument, ficha: FichaState, unit: number, fontFactor: number): Promise<void> {
  const u = (value: number) => value * unit;
  const font = (size: number) => doc.setFontSize(size * fontFactor);
  const leftX = u(10);
  const leftW = u(122);
  const rightX = u(136);
  const rightW = u(64);
  const top = u(32);
  const border = () => {
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(u(0.3));
  };
  const card = (x: number, y: number, w: number, h: number, shaded = false) => {
    doc.setFillColor(shaded ? 249 : 255, shaded ? 250 : 255, shaded ? 251 : 255);
    border();
    doc.roundedRect(x, y, w, h, u(2.5), u(2.5), 'FD');
  };
  const label = (title: string, x: number, y: number) => {
    font(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text(title, x, y);
  };

  // Product identification and fabric.
  card(leftX, top, leftW, u(18));
  label('IDENTIFICAÇÃO DO PRODUTO', leftX + u(4), top + u(5));
  const code = ficha.code || 'CÓDIGO';
  font(15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(24, 24, 27);
  const codeWidth = doc.getTextWidth(code);
  if (codeWidth > u(40)) font(15 * u(40) / codeWidth);
  doc.text(code, leftX + u(4), top + u(13));
  card(leftX + u(46), top + u(2), u(22), u(14), true);
  label('TECIDO', leftX + u(48), top + u(6));
  font(6);
  doc.setTextColor(39, 39, 42);
  doc.text(doc.splitTextToSize(ficha.fabric || '—', u(18))[0], leftX + u(48), top + u(10));

  // Notes are deliberately spacious for handwritten and typed instructions.
  const notesY = top + u(20.5);
  card(leftX, notesY, leftW, u(28));
  label('OBSERVAÇÕES:', leftX + u(4), notesY + u(5));
  if (ficha.observations) {
    font(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(39, 39, 42);
    const lines = doc.splitTextToSize(ficha.observations, leftW - u(8)).slice(0, 6);
    doc.text(lines, leftX + u(4), notesY + u(10), { lineHeightFactor: 1.35 });
  }

  const backgroundY = notesY + u(31.5);
  card(leftX, backgroundY, u(50), u(13), true);
  label('FUNDO', leftX + u(2), backgroundY + u(4));
  font(6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(39, 39, 42);
  doc.text(doc.splitTextToSize(ficha.background || '—', u(46))[0], leftX + u(2), backgroundY + u(8.5));

  const colorsY = backgroundY + u(16);
  const colorsH = u(279) - colorsY;
  card(leftX, colorsY, leftW, colorsH);
  font(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(24, 24, 27);
  doc.text('CORES DA ESTAMPA', leftX + u(4), colorsY + u(6));
  const pillX = leftX + leftW - u(26);
  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(254, 215, 170);
  doc.setLineWidth(u(0.2));
  doc.roundedRect(pillX, colorsY + u(2.5), u(22), u(4.5), u(1.2), u(1.2), 'FD');
  font(5.5);
  doc.setTextColor(234, 88, 12);
  doc.text('Cores Reais', pillX + u(11), colorsY + u(5.7), { align: 'center' });
  doc.setDrawColor(244, 244, 245);
  doc.line(leftX + u(2), colorsY + u(8.5), leftX + leftW - u(2), colorsY + u(8.5));

  const colors = (ficha.colors || []).slice(0, 14);
  if (!colors.length) {
    font(7);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(161, 161, 170);
    doc.text('Nenhuma cor inserida ainda.', leftX + leftW / 2, colorsY + u(19), { align: 'center' });
  }
  const rowH = Math.min(u(16.5), (colorsH - u(12)) / Math.max(colors.length, 10));
  colors.forEach((color, index) => {
    const rowY = colorsY + u(9.5) + index * rowH;
    font(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text(String(color.tela ?? index + 1).padStart(2, '0'), leftX + u(4), rowY + rowH * 0.55);
    const rgb = hexToRgb(color.hex || '#FFFFFF');
    doc.setFillColor(rgb.r, rgb.g, rgb.b);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(u(0.1));
    doc.roundedRect(leftX + u(11), rowY + u(1.2), rowH - u(2.4), rowH - u(2.4), u(1.2), u(1.2), 'FD');
    const textX = leftX + u(11) + rowH + u(0.1);
    font(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    const nameWidth = leftX + u(color.complement?.trim() ? 66 : 94) - textX;
    doc.text(doc.splitTextToSize(color.name || 'Cor não definida', nameWidth)[0], textX, rowY + rowH * 0.42);
    font(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 58, 138);
    const reference = `${color.reference || 'Sem referência'}${color.paletteTitle ? ' · ' + color.paletteTitle : ''}`;
    doc.text(doc.splitTextToSize(reference, nameWidth)[0], textX, rowY + rowH * 0.78);
    if (color.complement?.trim()) {
      font(5.3);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(209, 46, 46);
      const finish = doc.splitTextToSize(color.complement.trim().toUpperCase(), u(28)).slice(0, 2);
      doc.text(finish, leftX + leftW - u(25), rowY + rowH * (finish.length > 1 ? 0.38 : 0.58), {
        align: 'right', lineHeightFactor: 1.1,
      });
    }
    font(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 131, 0);
    doc.text(color.hex?.toUpperCase() || '#—', leftX + leftW - u(4), rowY + rowH * 0.55, { align: 'right' });
    doc.setDrawColor(244, 244, 245);
    doc.setLineWidth(u(0.2));
    doc.line(leftX + u(3), rowY + rowH, leftX + leftW - u(3), rowY + rowH);
  });

  // Both image cards have independent images and the same grade.
  const drawImageCard = async (title: string, source: string | null | undefined, y: number) => {
    card(rightX, y, rightW, u(96));
    font(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    doc.text(title, rightX + u(4), y + u(6));
    font(6);
    doc.setTextColor(255, 131, 0);
    const placement = ficha.placement?.toLowerCase().includes('frente') || !ficha.placement ? 'FRENTE' : ficha.placement.toUpperCase();
    doc.text(doc.splitTextToSize(placement, u(27))[0], rightX + rightW - u(4), y + u(6), { align: 'right' });
    card(rightX + u(3), y + u(8.5), rightW - u(6), u(79), true);
    const hasImage = source && await addContainedImage(doc, source, rightX + u(4), y + u(9.5), rightW - u(8), u(77));
    if (!hasImage) {
      font(6.5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(161, 161, 170);
      doc.text(title === 'ARTE / PEÇA' ? 'Arte / Peça da Estampa' : 'Close da Estampa', rightX + rightW / 2, y + u(48), { align: 'center' });
    }
    font(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    doc.text(ficha.grade || '2-4-6-8-10-12', rightX + rightW / 2, y + u(93), { align: 'center' });
  };
  await drawImageCard('ARTE / PEÇA', ficha.imageData, top);
  await drawImageCard('CLOSE ESTAMPA', ficha.closeupImageData, top + u(99.5));

  const productionY = top + u(199);
  card(rightX, productionY, rightW, u(48), true);
  label('PRODUÇÃO', rightX + u(4), productionY + u(5));
  font(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(doc.splitTextToSize(ficha.machine || ficha.supplier || 'Silemar', rightW - u(8))[0], rightX + u(4), productionY + u(12));
  [
    { label: 'PONTO', value: ficha.point || 'Redondo' },
    { label: 'ÂNGULO', value: ficha.angle || '67,5' },
    { label: 'LINHAS/CM', value: ficha.lines || '19,5' },
  ].forEach((spec, index) => {
    const y = productionY + u(20 + index * 8);
    label(spec.label, rightX + u(4), y);
    font(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(39, 39, 42);
    doc.text(spec.value, rightX + rightW - u(4), y, { align: 'right' });
  });
}

let cachedLogoDataUrl: string | null = null;
export async function getLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  if (typeof window === 'undefined') return null;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = '/assets/logo.svg';
    });
    const canvas = document.createElement('canvas');
    canvas.width = 278;
    canvas.height = 84;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    cachedLogoDataUrl = canvas.toDataURL('image/png');
    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

/**
 * Generates an exact, high-resolution A4 technical ficha PDF.
 * Never produces empty or corrupted files.
 */
export async function exportReferencePdf(fichas: readonly FichaState[], printerName = 'Cores Digitais'): Promise<Blob> {
  if (!fichas.length) throw new Error('Selecione pelo menos uma ficha da referência para exportar.');
  const ficha = fichas[0];
  const referenceIds = new Set(fichas.map(item => item.referenceId).filter(Boolean));
  const code = ficha.code.trim().toLocaleUpperCase('pt-BR');
  if (referenceIds.size > 1 || fichas.some(item => item.code.trim().toLocaleUpperCase('pt-BR') !== code)) {
    throw new Error('O PDF deve conter somente fichas da mesma referência. Selecione uma referência por vez.');
  }
  if (new Set(fichas.map(item => item.id)).size !== fichas.length) {
    throw new Error('A referência contém fichas duplicadas. Reabra a referência antes de exportar.');
  }
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;

  // Set document metadata for professional indexing
  doc.setDocumentProperties({
    title: `Ficha Técnica - ${ficha.code || 'Referência'} - ALPHA CARTELAS`,
    subject: `Ficha de Estamparia ${ficha.type === 'sublimation' ? 'Sublimação' : 'Silk'}`,
    author: 'ALPHA CARTELAS / Fabrijet',
    keywords: 'Alpha Cartelas, Estamparia, Ficha Técnica, Silk, Sublimação, Pantone',
    creator: 'ALPHA CARTELAS System (Henrique Design)',
  });

  for (const [index, ficha] of fichas.entries()) {
  if (index > 0) doc.addPage('a4', 'portrait');

  // Each reference member keeps its own complete A4 page and images.
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Brand Header with official logo if available
  const logoData = await getLogoDataUrl();
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', margin, margin + 2, 34, 10.3);
    } catch {
      // fallback text
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(255, 131, 0);
      doc.text('alphabeto', margin, margin + 9);
    }
  }

  const isSublimation = ficha.type === 'sublimation';

  // Screen numbering is intentionally omitted from exported files.
  const pillY = margin + 2;

  if (!isSublimation) {
    // Underneath pill: Desenhista & Modelista
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text('DESENHISTA', pageWidth / 2 - 16, pillY + 9.5, { align: 'center' });
    doc.text('MODELISTA', pageWidth / 2 + 16, pillY + 9.5, { align: 'center' });

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(39, 39, 42);
    doc.text(ficha.designer || '—', pageWidth / 2 - 16, pillY + 13.5, { align: 'center' });
    doc.text(ficha.patternMaker || '—', pageWidth / 2 + 16, pillY + 13.5, { align: 'center' });
  }

  // Process title matches the sheet preview; reference and collection stay in the body.
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(161, 161, 170);
  doc.text(isSublimation ? 'FICHA TÉCNICA DE SUBLIMAÇÃO' : 'FICHA TÉCNICA DE SILK', pageWidth - margin, margin + 4, { align: 'right' });
  doc.setFontSize(15);
  doc.setTextColor(255, 131, 0);
  doc.text(isSublimation ? 'SUBLIMAÇÃO' : 'SILK', pageWidth - margin, margin + 10.5, { align: 'right' });

  // Orange horizontal bar
  doc.setFillColor(255, 131, 0);
  doc.roundedRect(margin, margin + 19, contentWidth, 0.9, 0.45, 0.45, 'F');

  // SILK LAYOUT
  if (!isSublimation) await drawSilkBody(doc, ficha, 1, 1);

  // SUBLIMAÇÃO LAYOUT
  if (isSublimation) {
    // Card 1: Referência / Item, Desenhista & Tecido
    const subCard1Y = margin + 22;
    const subCard1H = 31;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, subCard1Y, contentWidth, subCard1H, 2.5, 2.5, 'FD');

    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text('REFERÊNCIA / ITEM', margin + 4, subCard1Y + 5.5);

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    doc.text(`${ficha.code || '65356'} / ${ficha.jobLine || '7C Abril'}`, margin + 4, subCard1Y + 14);

    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text('DESENHISTA', margin + contentWidth * 0.7, subCard1Y + 5.5);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(39, 39, 42);
    doc.text(ficha.designer || '—', margin + contentWidth * 0.7, subCard1Y + 13);

    doc.setDrawColor(244, 244, 245);
    doc.line(margin + 4, subCard1Y + 17, margin + contentWidth - 4, subCard1Y + 17);
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text('TECIDO', margin + 4, subCard1Y + 22);
    doc.setFontSize(8.5);
    doc.setTextColor(39, 39, 42);
    doc.text(doc.splitTextToSize(ficha.fabric || '—', contentWidth - 8)[0], margin + 4, subCard1Y + 28);

    // Card 2: Fotos da Estampa
    const subCard2Y = subCard1Y + subCard1H + 3.5;
    const subCard2H = 115;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, subCard2Y, contentWidth, subCard2H, 2.5, 2.5, 'FD');

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    doc.text('FOTOS DA ESTAMPA', margin + 4, subCard2Y + 6);

    // Pill: Pantones incluídos
    const pantonePillW = 28;
    const pantonePillX = margin + contentWidth - 4 - pantonePillW;
    const pantonePillY = subCard2Y + 2.5;

    doc.setFillColor(255, 131, 0);
    doc.roundedRect(pantonePillX, pantonePillY, pantonePillW, 4.5, 1.2, 1.2, 'F');
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('Pantones incluídos', pantonePillX + pantonePillW / 2, pantonePillY + 3.2, {
      align: 'center',
    });

    // Large Photo Area
    const photoY = subCard2Y + 9;
    const photoH = subCard2H - 13;
    doc.setFillColor(249, 250, 251);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.2);
    doc.roundedRect(margin + 3, photoY, contentWidth - 6, photoH, 2, 2, 'FD');

    if (ficha.imageData) {
      const added = await addContainedImage(doc, ficha.imageData, margin + 4, photoY + 1, contentWidth - 8, photoH - 2);
      if (!added) throw new Error('Não foi possível incorporar a foto da estampa ao PDF. Reanexe a imagem e tente novamente.');
    } else {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(161, 161, 170);
      doc.text('ADICIONAR FOTO DA ESTAMPA', pageWidth / 2, photoY + photoH / 2, { align: 'center' });
    }

    // Card 3: Cores da Estampa (2 columns)
    const subCard3Y = subCard2Y + subCard2H + 3.5;
    const subCard3H = pageHeight - margin - 8 - subCard3Y;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, subCard3Y, contentWidth, subCard3H, 2.5, 2.5, 'FD');

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    doc.text('CORES DA ESTAMPA', margin + 4, subCard3Y + 6);

    // Profile pill
    const profPillW = 24;
    const profPillX = margin + contentWidth - 4 - profPillW;
    const profPillY = subCard3Y + 2.5;
    doc.setFillColor(255, 247, 237);
    doc.setDrawColor(254, 215, 170);
    doc.setLineWidth(0.2);
    doc.roundedRect(profPillX, profPillY, profPillW, 4.5, 1.2, 1.2, 'FD');
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(234, 88, 12);
    doc.text(
      printerName.toLowerCase().includes('mimaki') ? printerName : 'Mimaki TS300',
      profPillX + profPillW / 2,
      profPillY + 3.2,
      { align: 'center' }
    );

    // Separator line
    doc.setDrawColor(244, 244, 245);
    doc.setLineWidth(0.2);
    doc.line(margin + 2, subCard3Y + 8.5, margin + contentWidth - 2, subCard3Y + 8.5);

    // 2-column grid
    const colors = ficha.colors || [];
    const colW = (contentWidth - 14) / 2;
    const numRows = Math.max(1, Math.ceil(colors.length / 2));
    const subRowH = Math.min(14, Math.max(8, (subCard3H - 12) / numRows));

    colors.forEach((c, idx) => {
      const isColRight = idx % 2 === 1;
      const rowIdx = Math.floor(idx / 2);
      const colX = isColRight ? margin + 4 + colW + 6 : margin + 4;
      const y = subCard3Y + 9.5 + rowIdx * subRowH;

      if (y + subRowH > subCard3Y + subCard3H - 2) return;

      // Index
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(161, 161, 170);
      doc.text(String(c.tela ?? (idx + 1)).padStart(2, '0'), colX, y + subRowH * 0.55);

      // Swatch
      const rgb = hexToRgb(c.hex || '#FFFFFF');
      doc.setFillColor(rgb.r, rgb.g, rgb.b);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.1);
      doc.roundedRect(colX + 7, y + 1, subRowH - 2, subRowH - 2, 1.2, 1.2, 'FD');

      // Name
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(24, 24, 27);
      const nameTxt = doc.splitTextToSize(c.name || 'Cor não definida', colW - 35);
      doc.text(nameTxt[0] || 'Cor', colX + 7 + (subRowH - 2) + 2.5, y + subRowH * 0.42);

      // Reference
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 58, 138);
      const reference = `${c.reference || 'Sem referência'}${c.paletteTitle ? ` · ${c.paletteTitle}` : ''}`;
      doc.text(doc.splitTextToSize(reference, colW - 35)[0], colX + 7 + (subRowH - 2) + 2.5, y + subRowH * 0.78);

      // Orange Hex
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 131, 0);
      doc.text(c.hex?.toUpperCase() || '#—', colX + colW - 2, y + subRowH * 0.55, { align: 'right' });

      // Subtle separator
      doc.setDrawColor(244, 244, 245);
      doc.setLineWidth(0.2);
      doc.line(colX, y + subRowH, colX + colW, y + subRowH);
    });
  }

  // Footer note
  doc.setFillColor(228, 228, 231);
  doc.roundedRect(margin, pageHeight - margin - 2, pageWidth - margin * 2, 0.3, 0.15, 0.15, 'F');

  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(161, 161, 170);
  doc.text('ALPHA CARTELAS · FICHA TÉCNICA', margin, pageHeight - margin + 2);

  doc.setTextColor(255, 131, 0);
  doc.text('DESENVOLVIDO POR HENRIQUE DESIGN', pageWidth - margin, pageHeight - margin + 2, {
    align: 'right',
  });
  }

  const blob = doc.output('blob');
  if (!blob || blob.size < 600) {
    throw new Error('Falha ao gerar o arquivo PDF: tamanho insuficiente');
  }
  return blob;
}

/** Kept for callers explicitly exporting one individual sheet. */
export function exportFichaPdf(ficha: FichaState, printerName = 'Cores Digitais'): Promise<Blob> {
  return exportReferencePdf([ficha], printerName);
}

/** One legacy AI canvas with an individually grouped A4 sheet per member. */
export async function exportReferenceAi(fichas: readonly FichaState[], printerName = 'Cores Digitais'): Promise<Blob> {
  if (!fichas.length) throw new Error('Selecione pelo menos uma ficha da referência para exportar.');
  const first = fichas[0];
  generateReferenceAiFilename(first.code);
  const code = first.code.trim().toLocaleUpperCase('pt-BR');
  const referenceIds = new Set(fichas.map(ficha => ficha.referenceId).filter(Boolean));
  if (referenceIds.size > 1 || fichas.some(ficha => ficha.code.trim().toLocaleUpperCase('pt-BR') !== code)) {
    throw new Error('O arquivo AI deve conter somente fichas da mesma referência. Selecione uma referência por vez.');
  }
  if (new Set(fichas.map(ficha => ficha.id)).size !== fichas.length) {
    throw new Error('A referência contém fichas duplicadas. Reabra a referência antes de exportar.');
  }
  const sheetWidth = 595.28;
  const sheetHeight = 841.89;
  const gap = 24;
  const columns = Math.ceil(Math.sqrt(fichas.length));
  const rows = Math.ceil(fichas.length / columns);
  const doc = new LegacyAiDocument(columns * sheetWidth + (columns - 1) * gap, rows * sheetHeight + (rows - 1) * gap);
  for (let index = 0; index < fichas.length; index++) {
    const ficha = fichas[index];
    doc.beginSheet(index, `${first.code} - ${ficha.type === 'sublimation' ? 'Sublimação' : 'Silk'}`, (index % columns) * (sheetWidth + gap), Math.floor(index / columns) * (sheetHeight + gap));
    await drawLegacyAiSheet(doc, ficha, printerName);
    doc.endSheet();
  }
  return doc.toBlob(first.code);
}

/** Genuine legacy PostScript; native Illustrator editing still needs host validation. */
export function exportFichaAi(ficha: FichaState, printerName = 'Cores Digitais'): Promise<Blob> {
  return exportReferenceAi([ficha], printerName);
}

/** Retains the existing Illustrator export layout in point units. */
async function drawLegacyAiSheet(doc: LegacyAiDocument, ficha: FichaState, printerName: string): Promise<void> {
  const W = 595.28;
  const H = 841.89;
  const mm = 2.834667; // 1 mm in points
  const margin = 10 * mm; // 28.35 pt
  const contentWidth = W - margin * 2; // 538.58 pt

  // Base artboard background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, W, H, 'F');

  // Branding is optional; supplied ficha images are always mandatory.
  const logoData = await getLogoDataUrl();
  if (logoData) {
    await doc.addContainedImage(logoData, margin, margin + 2 * mm, 34 * mm, 10.3 * mm);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(255, 131, 0);
    doc.text('alphabeto', margin, margin + 10 * mm);
  }

  const isSublimation = ficha.type === 'sublimation';

  // Screen numbering is intentionally omitted from exported files.
  const pillY = margin + 2 * mm;

  if (!isSublimation) {
    // Underneath pill: Desenhista & Modelista
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text('DESENHISTA', W / 2 - 16 * mm, pillY + 9.5 * mm, { align: 'center' });
    doc.text('MODELISTA', W / 2 + 16 * mm, pillY + 9.5 * mm, { align: 'center' });

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(39, 39, 42);
    doc.text(ficha.designer || '—', W / 2 - 16 * mm, pillY + 13.5 * mm, { align: 'center' });
    doc.text(ficha.patternMaker || '—', W / 2 + 16 * mm, pillY + 13.5 * mm, { align: 'center' });
  }

  // Process title matches the sheet preview; reference and collection stay in the body.
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(161, 161, 170);
  doc.text(isSublimation ? 'FICHA TÉCNICA DE SUBLIMAÇÃO' : 'FICHA TÉCNICA DE SILK', W - margin, margin + 4 * mm, { align: 'right' });
  doc.setFontSize(18);
  doc.setTextColor(255, 131, 0);
  doc.text(isSublimation ? 'SUBLIMAÇÃO' : 'SILK', W - margin, margin + 10.5 * mm, { align: 'right' });

  // Orange horizontal bar
  doc.setFillColor(255, 131, 0);
  doc.roundedRect(margin, margin + 19 * mm, contentWidth, 0.9 * mm, 0.45 * mm, 0.45 * mm, 'F');

  // SILK LAYOUT
  if (!isSublimation) await drawSilkBody(doc, ficha, mm, 1.18);

  // SUBLIMAÇÃO LAYOUT
  if (isSublimation) {
    // Card 1: Referência / Item, Desenhista & Tecido
    const subCard1Y = margin + 22 * mm;
    const subCard1H = 31 * mm;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.8);
    doc.roundedRect(margin, subCard1Y, contentWidth, subCard1H, 2.5 * mm, 2.5 * mm, 'FD');

    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text('REFERÊNCIA / ITEM', margin + 4 * mm, subCard1Y + 5.5 * mm);

    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    doc.text(`${ficha.code || '65356'} / ${ficha.jobLine || '7C Abril'}`, margin + 4 * mm, subCard1Y + 14 * mm);

    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text('DESENHISTA', margin + contentWidth * 0.7, subCard1Y + 5.5 * mm);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(39, 39, 42);
    doc.text(ficha.designer || '—', margin + contentWidth * 0.7, subCard1Y + 13 * mm);

    doc.setDrawColor(244, 244, 245);
    doc.line(margin + 4 * mm, subCard1Y + 17 * mm, margin + contentWidth - 4 * mm, subCard1Y + 17 * mm);
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(161, 161, 170);
    doc.text('TECIDO', margin + 4 * mm, subCard1Y + 22 * mm);
    doc.setFontSize(10);
    doc.setTextColor(39, 39, 42);
    doc.text(doc.splitTextToSize(ficha.fabric || '—', contentWidth - 8 * mm)[0], margin + 4 * mm, subCard1Y + 28 * mm);

    // Card 2: Fotos da Estampa
    const subCard2Y = subCard1Y + subCard1H + 3.5 * mm;
    const subCard2H = 115 * mm;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.8);
    doc.roundedRect(margin, subCard2Y, contentWidth, subCard2H, 2.5 * mm, 2.5 * mm, 'FD');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    doc.text('FOTOS DA ESTAMPA', margin + 4 * mm, subCard2Y + 6 * mm);

    // Pill: Pantones incluídos
    const pantonePillW = 32 * mm;
    const pantonePillX = margin + contentWidth - 4 * mm - pantonePillW;
    const pantonePillY = subCard2Y + 2.5 * mm;

    doc.setFillColor(255, 131, 0);
    doc.roundedRect(pantonePillX, pantonePillY, pantonePillW, 4.5 * mm, 1.2 * mm, 1.2 * mm, 'F');
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('Pantones incluídos', pantonePillX + pantonePillW / 2, pantonePillY + 3.2 * mm, {
      align: 'center',
    });

    // Large Photo Area
    const photoY = subCard2Y + 9 * mm;
    const photoH = subCard2H - 13 * mm;
    doc.setFillColor(249, 250, 251);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.6);
    doc.roundedRect(margin + 3 * mm, photoY, contentWidth - 6 * mm, photoH, 2 * mm, 2 * mm, 'FD');

    if (ficha.imageData) {
      await doc.addContainedImage(ficha.imageData, margin + 4 * mm, photoY + 1 * mm, contentWidth - 8 * mm, photoH - 2 * mm);
    } else {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(161, 161, 170);
      doc.text('ADICIONAR FOTO DA ESTAMPA', W / 2, photoY + photoH / 2, { align: 'center' });
    }

    // Card 3: Cores da Estampa (2 columns)
    const subCard3Y = subCard2Y + subCard2H + 3.5 * mm;
    const subCard3H = H - margin - 8 * mm - subCard3Y;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.8);
    doc.roundedRect(margin, subCard3Y, contentWidth, subCard3H, 2.5 * mm, 2.5 * mm, 'FD');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 24, 27);
    doc.text('CORES DA ESTAMPA', margin + 4 * mm, subCard3Y + 6 * mm);

    // Profile pill
    const profPillW = 28 * mm;
    const profPillX = margin + contentWidth - 4 * mm - profPillW;
    const profPillY = subCard3Y + 2.5 * mm;
    doc.setFillColor(255, 247, 237);
    doc.setDrawColor(254, 215, 170);
    doc.setLineWidth(0.6);
    doc.roundedRect(profPillX, profPillY, profPillW, 4.5 * mm, 1.2 * mm, 1.2 * mm, 'FD');
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(234, 88, 12);
    doc.text(
      printerName.toLowerCase().includes('mimaki') ? printerName : 'Mimaki TS300',
      profPillX + profPillW / 2,
      profPillY + 3.2 * mm,
      { align: 'center' }
    );

    // Separator line
    doc.setDrawColor(244, 244, 245);
    doc.setLineWidth(0.6);
    doc.line(margin + 2 * mm, subCard3Y + 8.5 * mm, margin + contentWidth - 2 * mm, subCard3Y + 8.5 * mm);

    // 2-column grid
    const colors = ficha.colors || [];
    const colW = (contentWidth - 14 * mm) / 2;
    const numRows = Math.max(1, Math.ceil(colors.length / 2));
    const subRowH = Math.min(14 * mm, Math.max(8 * mm, (subCard3H - 12 * mm) / numRows));

    colors.forEach((c, idx) => {
      const isColRight = idx % 2 === 1;
      const rowIdx = Math.floor(idx / 2);
      const colX = isColRight ? margin + 4 * mm + colW + 6 * mm : margin + 4 * mm;
      const y = subCard3Y + 9.5 * mm + rowIdx * subRowH;

      if (y + subRowH > subCard3Y + subCard3H - 2 * mm) return;

      // Index
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(161, 161, 170);
      doc.text(String(c.tela ?? (idx + 1)).padStart(2, '0'), colX, y + subRowH * 0.55);

      // Swatch
      const rgb = hexToRgb(c.hex || '#FFFFFF');
      doc.setFillColor(rgb.r, rgb.g, rgb.b);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.3);
      doc.roundedRect(colX + 7 * mm, y + 1 * mm, subRowH - 2 * mm, subRowH - 2 * mm, 1.2 * mm, 1.2 * mm, 'FD');

      // Name
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(24, 24, 27);
      const nameTxt = doc.splitTextToSize(c.name || 'Cor não definida', colW - 35 * mm);
      doc.text(nameTxt[0] || 'Cor', colX + 7 * mm + (subRowH - 2 * mm) + 2.5 * mm, y + subRowH * 0.42);

      // Reference
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 58, 138);
      const reference = `${c.reference || 'Sem referência'}${c.paletteTitle ? ` · ${c.paletteTitle}` : ''}`;
      doc.text(doc.splitTextToSize(reference, colW - 35 * mm)[0], colX + 7 * mm + (subRowH - 2 * mm) + 2.5 * mm, y + subRowH * 0.78);

      // Orange Hex
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 131, 0);
      doc.text(c.hex?.toUpperCase() || '#—', colX + colW - 2 * mm, y + subRowH * 0.55, { align: 'right' });

      // Subtle separator
      doc.setDrawColor(244, 244, 245);
      doc.setLineWidth(0.6);
      doc.line(colX, y + subRowH, colX + colW, y + subRowH);
    });
  }

  // Footer note
  doc.setFillColor(228, 228, 231);
  doc.roundedRect(margin, H - margin - 2 * mm, W - margin * 2, 0.3 * mm, 0.15 * mm, 0.15 * mm, 'F');

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(161, 161, 170);
  doc.text('ALPHA CARTELAS · FICHA TÉCNICA', margin, H - margin + 2 * mm);

  doc.setTextColor(255, 131, 0);
  doc.text('DESENVOLVIDO POR HENRIQUE DESIGN', W - margin, H - margin + 2 * mm, {
    align: 'right',
  });

}
