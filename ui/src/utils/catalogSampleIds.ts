import type { Palette, PaletteColorItem, PrinterProfile } from '../types';
import { normalizePaletteItem } from './colorUtils';

export function catalogSampleId(item: PaletteColorItem, index: number): string {
  if (item && !Array.isArray(item) && typeof item.sampleId === 'string' &&
    /^[a-zA-Z0-9_-]{1,80}$/.test(item.sampleId)) return item.sampleId;
  return 'am-' + (index + 1);
}

/** Give older samples stable identities before editing or changing their order. */
export function identifyPaletteSamples(palette: Palette): Palette {
  return {
    ...palette,
    items: palette.items.map((item, index) => ({
      ...(Array.isArray(item) ? normalizePaletteItem(item) : item),
      sampleId: catalogSampleId(item, index),
    })),
  };
}

/** Printer overrides in existing catalogs are indexed by the current sample position. */
export function shiftPaletteOverrides(profiles: PrinterProfile[], paletteId: string, removed: number) {
  const prefix = paletteId + ':';
  function shift(values: Record<string, string> | undefined) {
    if (!values) return values;
    return Object.fromEntries(Object.entries(values).flatMap(([key, value]) => {
      if (!key.startsWith(prefix)) return [[key, value]];
      const position = Number(key.slice(prefix.length));
      if (position === removed) return [];
      return [[position > removed ? prefix + (position - 1) : key, value]];
    }));
  }
  return profiles.map(profile => ({
    ...profile, overrides: shift(profile.overrides), hexes: shift(profile.hexes),
  }));
}
