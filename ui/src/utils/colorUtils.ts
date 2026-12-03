import { ColorMatch, ColorSample, Palette, PaletteColorItem } from '../types';
import tpgData from '../data/tpg.json';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface LabColor {
  l: number;
  a: number;
  b: number;
}

export function clampRgb(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value || 0)));
}

export function isValidHex(hex: string): boolean {
  return /^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(hex.trim());
}

export function normalizeHex(hex: string, fallback = '#000000'): string {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    return `#${clean.split('').map(c => c + c).join('').toUpperCase()}`;
  }
  if (clean.length === 6) {
    return `#${clean.toUpperCase()}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): RgbColor {
  const norm = normalizeHex(hex).replace('#', '');
  const r = parseInt(norm.substring(0, 2), 16);
  const g = parseInt(norm.substring(2, 4), 16);
  const b = parseInt(norm.substring(4, 6), 16);
  return {
    r: isNaN(r) ? 0 : r,
    g: isNaN(g) ? 0 : g,
    b: isNaN(b) ? 0 : b,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampRgb(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToLab(color: RgbColor): LabColor {
  const linear = (channel: number) => {
    const val = channel / 255;
    return val <= 0.04045 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  };
  const red = linear(color.r);
  const green = linear(color.g);
  const blue = linear(color.b);

  const x = (red * 0.4124564 + green * 0.3575761 + blue * 0.1804375) / 0.95047;
  const y = red * 0.2126729 + green * 0.7151522 + blue * 0.072175;
  const z = (red * 0.0193339 + green * 0.119192 + blue * 0.9503041) / 1.08883;

  const pivot = (val: number) => (val > 0.008856 ? Math.cbrt(val) : 7.787 * val + 16 / 116);
  const fx = pivot(x);
  const fy = pivot(y);
  const fz = pivot(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function labDistance(c1: LabColor, c2: LabColor): number {
  return Math.hypot(c1.l - c2.l, c1.a - c2.a, c1.b - c2.b);
}

function rgbDistanceSquared(c1: RgbColor, c2: RgbColor): number {
  const dr = c1.r - c2.r;
  const dg = c1.g - c2.g;
  const db = c1.b - c2.b;
  return dr * dr + dg * dg + db * db;
}

export interface CatalogColorEntry {
  name: string;
  reference: string;
  hex: string;
  paletteTitle: string;
  paletteId: string;
  paletteYear: number;
  lab: LabColor;
}

/** Collection year from titles such as "Verão 19/20" and "Inverno 2024". */
export function getPaletteYear(title: string): number {
  const match = title.match(/(?:Verão|Inverno)\s+(20\d{2}|\d{2})(?:\/\d{2})?\b/i)
    || title.match(/\b(20\d{2})\b/);
  if (!match) return 0;
  const year = Number(match[1]);
  return year < 100 ? 2000 + year : year;
}

export function comparePaletteRecency(first: string, second: string): number {
  const firstYear = getPaletteYear(first);
  const secondYear = getPaletteYear(second);
  const firstRecent = firstYear >= 2019 ? 1 : 0;
  const secondRecent = secondYear >= 2019 ? 1 : 0;
  return secondRecent - firstRecent || secondYear - firstYear;
}

/** Matches names without accents and Pantone references with or without separators. */
export function matchesCatalogSearch(value: string, query: string): boolean {
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const term = normalize(query);
  if (!term) return true;
  const candidate = normalize(value);
  if (candidate.includes(term)) return true;
  return /^[\d\s-]+$/.test(term) && candidate.replace(/[\s-]/g, '').includes(term.replace(/[\s-]/g, ''));
}

/**
 * Normalizes a Pantone reference code to XX-XXXX format for lookup in tpg.json
 */
export function canonicalTpgReference(value: string | undefined | null): string {
  const match = String(value || '').trim().match(/(?:^|\D)(\d{2})-?(\d{4})(?:\D|$)/);
  return match ? `${match[1]}-${match[2]}` : '';
}

/**
 * Retrieves official Pantone TPG hex if available
 */
export function getOfficialTpgHex(reference: string | undefined | null): string | null {
  const canon = canonicalTpgReference(reference);
  if (!canon) return null;
  const hex = (tpgData as Record<string, string>)[canon];
  return hex ? normalizeHex(hex) : null;
}

/**
 * Robust getter for color sample name
 */
export function getItemName(item: PaletteColorItem | undefined | null): string {
  if (!item) return '';
  if (typeof item === 'object' && !Array.isArray(item)) {
    return item.name || '';
  }
  return String(item[0] || '');
}

/**
 * Robust getter for color sample reference
 */
export function getItemReference(item: PaletteColorItem | undefined | null): string {
  if (!item) return '';
  if (typeof item === 'object' && !Array.isArray(item)) {
    return item.reference || '';
  }
  return String(item[1] || '');
}

export function swatchReference(reference: string): string {
  return reference.toUpperCase().includes('TPG') ? reference : `${reference || 'S/ REF'} TPG`;
}

export function swatchProfileLabel(id: string, name: string): string {
  if (id === 'cores-reais') return 'TPG';
  if (id === 'cores-digitais') return 'DIGITAL';
  return name.trim().split(/\s+/)[0] || 'PERFIL';
}

/**
 * Robust getter for color sample status
 */
export function getItemStatus(item: PaletteColorItem | undefined | null): string {
  if (!item) return 'none';
  if (typeof item === 'object' && !Array.isArray(item)) {
    return item.status || 'none';
  }
  return String(item[3] || 'none');
}

/**
 * Robust getter for color sample notes
 */
export function getItemNotes(item: PaletteColorItem | undefined | null): string {
  if (!item) return '';
  if (typeof item === 'object' && !Array.isArray(item)) {
    return item.notes || '';
  }
  return String(item[4] || '');
}

/**
 * Resolves the effective HEX value according to active profile:
 * - 'cores-digitais' -> Digital RGB/HEX
 * - 'cores-reais' -> Real Pantone TPG HEX (or fallback to digital if no pantone exists)
 * - Custom printer profile (e.g. Mimaki) -> Profile override HEX or digital fallback
 */
export function getItemHex(
  item: PaletteColorItem | undefined | null,
  activeProfileId: string = 'cores-digitais',
  printerOverrides: Record<string, string> = {},
  sampleKey?: string
): string {
  if (!item) return '#000000';

  // 1. Profile-specific overrides have precedence if defined
  if (sampleKey && printerOverrides[sampleKey]) {
    return normalizeHex(printerOverrides[sampleKey]);
  }

  const isObj = typeof item === 'object' && !Array.isArray(item);

  // 2. Cores Reais: Return Pantone TPG value
  if (activeProfileId === 'cores-reais') {
    if (isObj && item.profiles?.real?.hex) {
      return normalizeHex(item.profiles.real.hex);
    }
    if (isObj && item.realHex) {
      return normalizeHex(item.realHex);
    }
    if (Array.isArray(item) && item[5]) {
      return normalizeHex(item[5]);
    }
    // Check canonical TPG reference
    const ref = getItemReference(item);
    const name = getItemName(item);
    const tpgHex = getOfficialTpgHex(ref) || getOfficialTpgHex(name);
    if (tpgHex) return tpgHex;

    // Fallback to digital hex if no real color exists (e.g., special colors without pantone)
  }

  // 3. Cores Digitais (or fallback)
  if (isObj && item.profiles?.digital?.hex) {
    return normalizeHex(item.profiles.digital.hex);
  }
  if (isObj && item.hex) {
    return normalizeHex(item.hex);
  }
  if (Array.isArray(item) && item[2]) {
    return normalizeHex(item[2]);
  }

  return '#000000';
}

/**
 * Resolves the effective RGB values according to active profile
 */
export function getItemRgb(
  item: PaletteColorItem | undefined | null,
  activeProfileId: string = 'cores-digitais',
  printerOverrides: Record<string, string> = {},
  sampleKey?: string
): RgbColor {
  const hex = getItemHex(item, activeProfileId, printerOverrides, sampleKey);
  return hexToRgb(hex);
}

/**
 * Normalizes any palette item (tuple or object) into a fully populated ColorSample
 */
export function normalizePaletteItem(item: any): ColorSample {
  if (!item) {
    const emptyHex = '#000000';
    const sample: ColorSample = {
      name: '',
      reference: '',
      hex: emptyHex,
      status: 'none',
      notes: '',
      linha1: '',
      linha2: '',
      fio: '',
      c: '',
      profiles: {
        digital: { hex: emptyHex, rgb: { r: 0, g: 0, b: 0 } },
        real: { hex: emptyHex, rgb: { r: 0, g: 0, b: 0 } },
      },
      digitalHex: emptyHex,
      realHex: emptyHex,
      0: '',
      1: '',
      2: emptyHex,
      3: 'none',
      4: '',
      5: emptyHex,
    };
    return sample;
  }

  const isObj = typeof item === 'object' && !Array.isArray(item);
  const name = isObj ? (item.name || '') : String(item[0] || '');
  const reference = isObj ? (item.reference || '') : String(item[1] || '');
  const digitalHex = normalizeHex(isObj ? (item.profiles?.digital?.hex || item.hex || item[2] || '#000000') : (item[2] || '#000000'));
  const status = isObj ? (item.status || 'none') : String(item[3] || 'none');
  const notes = isObj ? (item.notes || '') : String(item[4] || '');

  let realHex = isObj ? (item.profiles?.real?.hex || item.realHex) : (item[5] || '');
  let pantone = isObj ? item.profiles?.real?.pantone : undefined;

  if (!realHex) {
    const canon = canonicalTpgReference(reference) || canonicalTpgReference(name);
    if (canon && (tpgData as Record<string, string>)[canon]) {
      realHex = normalizeHex((tpgData as Record<string, string>)[canon]);
      pantone = `${canon} TPG`;
    } else {
      realHex = digitalHex;
    }
  } else {
    realHex = normalizeHex(realHex);
  }

  const sample: ColorSample = {
    name,
    reference,
    hex: digitalHex,
    status,
    notes,
    linha1: isObj && typeof item.linha1 === 'string' ? item.linha1 : '',
    linha2: isObj && typeof item.linha2 === 'string' ? item.linha2 : '',
    fio: isObj && typeof item.fio === 'string' ? item.fio : '',
    c: isObj && typeof item.c === 'string' ? item.c : '',
    profiles: {
      digital: {
        hex: digitalHex,
        rgb: hexToRgb(digitalHex),
      },
      real: {
        hex: realHex,
        rgb: hexToRgb(realHex),
        ...(pantone ? { pantone } : {}),
      },
    },
    digitalHex,
    realHex,
    0: name,
    1: reference,
    2: digitalHex,
    3: status,
    4: notes,
    5: realHex,
  };

  return sample;
}

/**
 * Builds catalog entries considering active printer profile and overrides
 */
export function buildCatalogEntries(
  palettes: Palette[],
  printerOverrides: Record<string, string> = {},
  activeProfileId: string = 'cores-digitais'
): CatalogColorEntry[] {
  const list: CatalogColorEntry[] = [];
  palettes.forEach(palette => {
    const paletteYear = getPaletteYear(palette.title);
    palette.items.forEach((item, index) => {
      const key = `${palette.id}:${index}`;
      const effectiveHex = getItemHex(item, activeProfileId, printerOverrides, key);
      const rgb = hexToRgb(effectiveHex);
      list.push({
        name: getItemName(item),
        reference: getItemReference(item),
        hex: effectiveHex,
        paletteTitle: palette.title,
        paletteId: palette.id,
        paletteYear,
        lab: rgbToLab(rgb),
      });
    });
  });
  return list.sort((a, b) => comparePaletteRecency(a.paletteTitle, b.paletteTitle));
}

export function findClosestColor(
  targetRgb: RgbColor,
  catalog: CatalogColorEntry[],
  excludeKeys: Set<string> = new Set()
): ColorMatch | null {
  if (!catalog.length) return null;
  const targetLab = rgbToLab(targetRgb);

  let best: CatalogColorEntry | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const entry of catalog) {
    const key = `${entry.reference} · ${entry.paletteTitle}`;
    if (excludeKeys.has(key)) continue;

    const dist = labDistance(targetLab, entry.lab);
    // Prefer a 2019+ collection when its color is comparably close.
    const year = entry.paletteYear ?? getPaletteYear(entry.paletteTitle);
    const score = dist + (year >= 2019 ? 0 : 5);
    if (score < bestScore - 0.0001 || (Math.abs(score - bestScore) <= 0.0001 && year > (best?.paletteYear ?? 0))) {
      bestScore = score;
      bestDist = dist;
      best = entry;
    }
  }

  if (!best) {
    best = catalog[0];
    bestDist = labDistance(targetLab, best.lab);
  }

  return {
    name: best.name,
    reference: best.reference,
    hex: best.hex,
    paletteTitle: best.paletteTitle,
    paletteId: best.paletteId,
    distance: bestDist,
    similarity: Math.max(0, Math.min(100, Math.round(100 - bestDist * 2))),
  };
}

/**
 * Extracts dominant colors from an image using weighted clustering
 */
export function extractColorsFromCanvas(
  img: HTMLImageElement,
  requestedCount: number
): { r: number; g: number; b: number; hex: string; weight: number; coverage: number; lab: LabColor }[] {
  const maxDim = 220;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || 100) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || 100) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  ctx.drawImage(img, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  const totalPixels = width * height;
  const step = Math.max(1, Math.floor(totalPixels / 48000));

  const buckets = new Map<number, { r: number; g: number; b: number; weight: number }>();
  let sampledCount = 0;

  for (let i = 0; i < totalPixels; i += step) {
    const off = i * 4;
    const alpha = data[off + 3] / 255;
    if (alpha < 0.08) continue;

    const r = Math.round(data[off] * alpha + 255 * (1 - alpha));
    const g = Math.round(data[off + 1] * alpha + 255 * (1 - alpha));
    const b = Math.round(data[off + 2] * alpha + 255 * (1 - alpha));

    // Quantize 4 bits
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const existing = buckets.get(key) || { r: 0, g: 0, b: 0, weight: 0 };
    existing.r += r;
    existing.g += g;
    existing.b += b;
    existing.weight += 1;
    buckets.set(key, existing);
    sampledCount++;
  }

  if (sampledCount === 0) return [];

  const candidates = [...buckets.values()]
    .map(b => ({
      r: b.r / b.weight,
      g: b.g / b.weight,
      b: b.b / b.weight,
      weight: b.weight,
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 512);

  if (!candidates.length) return [];

  const targetCount = Math.min(Math.max(1, requestedCount), candidates.length);
  const centers: { r: number; g: number; b: number; weight: number }[] = [{ ...candidates[0] }];

  while (centers.length < targetCount) {
    let nextBest: (typeof candidates)[0] | null = null;
    let maxScore = -1;

    for (const c of candidates) {
      const minDist = Math.min(...centers.map(center => rgbDistanceSquared(c, center)));
      const score = Math.log2(c.weight + 1) * minDist;
      if (score > maxScore) {
        maxScore = score;
        nextBest = c;
      }
    }

    if (!nextBest || centers.some(c => rgbDistanceSquared(c, nextBest!) < 2)) break;
    centers.push({ ...nextBest });
  }

  // K-means refinement (4 iterations)
  for (let iter = 0; iter < 4; iter++) {
    const groups = centers.map(() => ({ r: 0, g: 0, b: 0, weight: 0 }));
    for (const c of candidates) {
      let bestIdx = 0;
      let minD = Number.POSITIVE_INFINITY;
      centers.forEach((center, idx) => {
        const d = rgbDistanceSquared(c, center);
        if (d < minD) {
          minD = d;
          bestIdx = idx;
        }
      });
      groups[bestIdx].r += c.r * c.weight;
      groups[bestIdx].g += c.g * c.weight;
      groups[bestIdx].b += c.b * c.weight;
      groups[bestIdx].weight += c.weight;
    }

    groups.forEach((g, idx) => {
      if (g.weight > 0) {
        centers[idx].r = g.r / g.weight;
        centers[idx].g = g.g / g.weight;
        centers[idx].b = g.b / g.weight;
        centers[idx].weight = g.weight;
      }
    });
  }

  const totalClusterWeight = centers.reduce((sum, c) => sum + c.weight, 0) || 1;

  return centers
    .sort((a, b) => b.weight - a.weight)
    .map(c => {
      const r = clampRgb(c.r);
      const g = clampRgb(c.g);
      const b = clampRgb(c.b);
      return {
        r,
        g,
        b,
        hex: rgbToHex(r, g, b),
        weight: c.weight,
        coverage: c.weight / totalClusterWeight,
        lab: rgbToLab({ r, g, b }),
      };
    });
}
