import { jsPDF } from 'jspdf';
import type { Palette } from '../types';
import { getItemHex, getItemName, getItemReference, hexToRgb, swatchProfileLabel, swatchReference } from './colorUtils';
import { getLogoDataUrl } from './exportUtils';
import { addPdfSansFonts } from './pdfSansFonts';
import { SWATCH_EXPORT_HEIGHT, SWATCH_EXPORT_WIDTH } from './swatchImage';

const MARGIN = 12;
const DEFAULT_COLUMNS = 8;
const STANDARD_GRID_CAPACITY = 60;
const COLUMN_GAP = 3;
const ROW_GAP = 5;
const GRID_TOP = 48;
const FOOTER_BASELINE_INSET = 16;
const FOOTER_RULE_OFFSET = 6;
const GRID_FOOTER_GAP = 6;
const INK = '#18181B';
const SECONDARY = '#60606B';
const LINE = '#E0E0E4';
const BRAND = '#FF8300';

function fitText(doc: jsPDF, text: string, size: number, maxWidth: number) {
  doc.setFontSize(size);
  const width = doc.getTextWidth(text);
  if (width > maxWidth) doc.setFontSize(size * maxWidth / width);
}

function fitCardGrid(doc: jsPDF, itemCount: number) {
  const availableWidth = doc.internal.pageSize.getWidth() - 2 * MARGIN;
  const availableHeight = doc.internal.pageSize.getHeight() - FOOTER_BASELINE_INSET - FOOTER_RULE_OFFSET - GRID_FOOTER_GAP - GRID_TOP;
  const defaultCardWidth = (availableWidth - (DEFAULT_COLUMNS - 1) * COLUMN_GAP) / DEFAULT_COLUMNS;
  const defaultCardHeight = defaultCardWidth * SWATCH_EXPORT_HEIGHT / SWATCH_EXPORT_WIDTH;
  const gridWidth = (columns: number) => columns * defaultCardWidth + (columns - 1) * COLUMN_GAP;
  const fitScale = (columns: number) => {
    const rows = Math.max(1, Math.ceil(itemCount / columns));
    const gridHeight = rows * defaultCardHeight + (rows - 1) * ROW_GAP;
    return Math.min(availableWidth / gridWidth(columns), availableHeight / gridHeight);
  };

  // Find the largest uniform card size that fits all colors above the footer.
  let columns = DEFAULT_COLUMNS;
  let scale = fitScale(columns);
  for (let candidate = DEFAULT_COLUMNS + 1; candidate <= itemCount; candidate++) {
    if (availableWidth / gridWidth(candidate) <= scale) break;
    const candidateScale = fitScale(candidate);
    if (candidateScale > scale) {
      columns = candidate;
      scale = candidateScale;
    }
  }

  return {
    columns,
    scale,
    cardWidth: defaultCardWidth * scale,
    columnStep: (defaultCardWidth + COLUMN_GAP) * scale,
    rowStep: (defaultCardHeight + ROW_GAP) * scale,
    left: MARGIN + (availableWidth - gridWidth(columns) * scale) / 2,
  };
}

function drawCard(doc: jsPDF, font: string, x: number, y: number, width: number, sizeScale: number, name: string, reference: string, hex: string, profile: string) {
  const scale = width / SWATCH_EXPORT_WIDTH;
  const height = SWATCH_EXPORT_HEIGHT * scale;
  const radius = 64 * scale;
  const left = x + 56 * scale;
  const right = x + width - 56 * scale;
  const row = (offset: number) => y + offset * scale;
  const { r, g, b } = hexToRgb(hex);

  // Match the individual card's proportions and visual hierarchy on paper.
  doc.saveGraphicsState();
  doc.roundedRect(x, y, width, height, radius, radius, null);
  doc.clip().discardPath();
  doc.setFillColor('#FFFFFF');
  doc.rect(x, y, width, height, 'F');
  doc.setFillColor(r, g, b);
  doc.rect(x, y, width, 366 * scale, 'F');
  doc.restoreGraphicsState();

  doc.setLineWidth(0.18 * sizeScale);
  doc.setDrawColor(LINE);
  doc.roundedRect(x, y, width, height, radius, radius, 'S');
  doc.line(x, row(366), x + width, row(366));

  doc.setFont(font, 'bold');
  doc.setTextColor(INK);
  fitText(doc, name, 9.5 * sizeScale, right - left);
  doc.text(name, left, row(508));

  doc.setFont(font, 'normal');
  doc.setTextColor(SECONDARY);
  fitText(doc, reference, 8 * sizeScale, right - left);
  doc.text(reference, left, row(602));

  doc.setDrawColor('#EFEFF1');
  doc.line(left, row(635), right, row(635));

  doc.setFont(font, 'bold');
  doc.setTextColor(INK);
  const badgePadding = 0.95 * sizeScale;
  const maxBadgeWidth = (right - left) * 0.47;
  fitText(doc, profile, 6.4 * sizeScale, maxBadgeWidth - 2 * badgePadding);
  const badgeWidth = doc.getTextWidth(profile) + 2 * badgePadding;
  doc.setFillColor('#F8F8F9');
  doc.setDrawColor(LINE);
  doc.roundedRect(right - badgeWidth, row(668), badgeWidth, 91 * scale, 0.65 * sizeScale, 0.65 * sizeScale, 'FD');
  doc.text(profile, right - badgePadding, row(734), { align: 'right' });

  fitText(doc, hex, 8.8 * sizeScale, right - left - badgeWidth - sizeScale);
  doc.text(hex, left, row(738));

  doc.setFont(font, 'normal');
  doc.setTextColor(SECONDARY);
  const rgb = `RGB ${r},${g},${b}`;
  fitText(doc, rgb, 7.2 * sizeScale, right - left);
  doc.text(rgb, left, row(836));
}

async function createPaletteDocument(
  palettes: readonly Palette[],
  title: string,
  profileId: string,
  profileName: string,
  overrides: Record<string, string>,
  layoutCapacity: number,
): Promise<Blob> {
  if (!palettes.length) throw new Error('Nenhuma cartela disponível para baixar.');
  // The PDF stores RGB on a 0–1 scale, so keep enough decimal places for 8-bit channels.
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true, precision: 10, putOnlyUsedFonts: true });
  doc.setProperties({ title, subject: `Alpha Cartelas · ${profileName}`, author: 'Henrique Design', creator: 'Alphabeto' });
  const [logo, font] = await Promise.all([
    getLogoDataUrl(),
    addPdfSansFonts(doc, 'AlphaCartelas').then(() => 'AlphaCartelas', () => 'helvetica'),
  ]);
  const profile = swatchProfileLabel(profileId, profileName);
  const grid = fitCardGrid(doc, layoutCapacity);
  palettes.forEach((palette, index) => {
    if (index > 0) doc.addPage();
    drawPalettePage(doc, palette, { profileId, profileName, overrides, logo, font, profile, grid });
  });
  return doc.output('blob');
}

function drawPalettePage(doc: jsPDF, palette: Palette, { profileId, profileName, overrides, logo, font, profile, grid }: {
  profileId: string;
  profileName: string;
  overrides: Record<string, string>;
  logo: string | null;
  font: string;
  profile: string;
  grid: ReturnType<typeof fitCardGrid>;
}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const right = pageWidth - MARGIN;
  const footer = pageHeight - FOOTER_BASELINE_INSET;
  const footerRule = footer - FOOTER_RULE_OFFSET;
  const colorCount = `${palette.items.length} ${palette.items.length === 1 ? 'COR' : 'CORES'}`;

  // Paint the page itself so Illustrator imports it as opaque white artwork.
  doc.setFillColor('#FFFFFF');
  doc.rect(0, 0, pageWidth, pageHeight, 'F');
  if (logo) {
    doc.addImage(logo, 'PNG', MARGIN, 16, 36, 36 * 42 / 139, 'alphabeto');
  } else {
    doc.setFont(font, 'bold');
    doc.setFontSize(16);
    doc.setTextColor('#9A4A00');
    doc.text('alphabeto', MARGIN, 23);
  }
  doc.setDrawColor(LINE);
  doc.setLineWidth(0.24);
  doc.line(54, 12, 54, 32);

  doc.setFont(font, 'bold');
  doc.setTextColor(INK);
  fitText(doc, palette.title, 24, right - 101);
  doc.text(palette.title, 61, 21);
  doc.setFont(font, 'normal');
  doc.setTextColor(SECONDARY);
  const subtitle = `ALPHA CARTELAS  ·  ${profileName}`;
  fitText(doc, subtitle, 9, right - 101);
  doc.text(subtitle, 61, 29);

  doc.setFont(font, 'bold');
  doc.setFontSize(9);
  doc.setTextColor(INK);
  const pillWidth = doc.getTextWidth(colorCount) + 9;
  doc.setFillColor('#F3F3F4');
  doc.roundedRect(right - pillWidth, 17, pillWidth, 8, 2, 2, 'F');
  doc.text(colorCount, right - pillWidth / 2, 22.15, { align: 'center' });

  doc.setFillColor(BRAND);
  doc.rect(MARGIN, 38, 25, 0.8, 'F');
  doc.setDrawColor(LINE);
  doc.line(MARGIN + 25, 38.4, right, 38.4);

  palette.items.forEach((item, index) => {
    const x = grid.left + (index % grid.columns) * grid.columnStep;
    const y = GRID_TOP + Math.floor(index / grid.columns) * grid.rowStep;
    const hex = getItemHex(item, profileId, overrides, `${palette.id}:${index}`).toUpperCase();
    drawCard(doc, font, x, y, grid.cardWidth, grid.scale, getItemName(item), swatchReference(getItemReference(item)), hex, profile);
  });

  doc.setDrawColor(LINE);
  doc.setLineWidth(0.24);
  doc.line(MARGIN, footerRule, right, footerRule);
  doc.setFont(font, 'bold');
  doc.setFontSize(8);
  doc.setTextColor(SECONDARY);
  doc.text('DESENVOLVIDO POR HENRIQUE DESIGN', MARGIN, footer);
}

function catalogGridCapacity(catalog: readonly Palette[], minimum = STANDARD_GRID_CAPACITY): number {
  return catalog.reduce((capacity, palette) => Math.max(capacity, palette.items.length), minimum);
}

export function createPalettePdf(
  palette: Palette,
  profileId: string,
  profileName: string,
  overrides: Record<string, string>,
  catalog: readonly Palette[],
): Promise<Blob> {
  // An individual download uses the same grid as the complete catalog.
  const capacity = catalogGridCapacity(catalog, Math.max(STANDARD_GRID_CAPACITY, palette.items.length));
  return createPaletteDocument([palette], palette.title, profileId, profileName, overrides, capacity);
}

export function createPaletteCollectionPdf(palettes: readonly Palette[], profileId: string, profileName: string, overrides: Record<string, string>): Promise<Blob> {
  return createPaletteDocument(palettes, 'Todas as cartelas Alphabeto', profileId, profileName, overrides, catalogGridCapacity(palettes));
}
