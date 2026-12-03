import type { FichaState, Palette } from '../types';
import { getItemName, getItemReference } from './colorUtils';

const TEXT_FIELDS = [
  'jobLine', 'fabric', 'designer', 'patternMaker', 'placement', 'price',
  'combination', 'background', 'observations', 'grade', 'machine', 'point',
  'angle', 'lines', 'supplier', 'production',
] as const;

export function parseIllustratorFicha(text: string, palettes: Palette[]): { ficha: FichaState; missingColors: number } {
  if (text.length > 12_000_000) throw new Error('Arquivo de ficha muito grande (máximo 12 MB).');
  let payload: unknown;
  try { payload = JSON.parse(text); } catch { throw new Error('O arquivo não contém um JSON válido.'); }
  if (!payload || typeof payload !== 'object') throw new Error('Arquivo de ficha inválido.');
  const document = payload as Record<string, unknown>;
  if (document.format !== 'alphabeto-ficha' || document.version !== 1 || !document.ficha || typeof document.ficha !== 'object') {
    throw new Error('Este arquivo não é uma ficha ALPHABETO compatível.');
  }
  const source = document.ficha as Record<string, unknown>;
  const code = String(source.code || '').trim().slice(0, 100);
  if (!code) throw new Error('A ficha precisa de uma referência/código.');
  const rawColors = source.colors;
  if (!Array.isArray(rawColors) || rawColors.length < 1 || rawColors.length > 14) {
    throw new Error('A ficha deve conter de 1 a 14 cores.');
  }
  let missingColors = 0;
  const colors = rawColors.map((raw, index) => {
    if (!raw || typeof raw !== 'object') throw new Error(`Cor ${index + 1} inválida.`);
    const color = raw as Record<string, unknown>;
    const hex = String(color.hex || '').toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(hex)) throw new Error(`HEX inválido na cor ${index + 1}.`);
    const paletteId = String(color.paletteId || '');
    const itemIndex = Number(color.itemIndex);
    const palette = palettes.find(entry => entry.id === paletteId);
    const sample = palette && Number.isInteger(itemIndex) && itemIndex >= 0 ? palette.items[itemIndex] : null;
    const catalogMatch = sample && getItemName(sample) === String(color.name || '') && getItemReference(sample) === String(color.reference || '');
    if (!catalogMatch) missingColors++;
    return {
      name: String(color.name || '').slice(0, 70),
      reference: String(color.reference || '').slice(0, 30),
      hex,
      paletteTitle: String(color.paletteTitle || palette?.title || '').slice(0, 70),
      paletteId: paletteId.slice(0, 80),
      itemIndex: Number.isInteger(itemIndex) && itemIndex >= 0 ? itemIndex : -1,
      tela: Math.max(1, Math.min(99, Math.trunc(Number(color.tela) || index + 1))),
      complement: String(color.complement || '').slice(0, 90),
    };
  });
  const imageData = typeof source.imageData === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(source.imageData)
    ? source.imageData : null;
  const now = new Date().toISOString();
  const ficha: FichaState = {
    id: `ficha-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
    code,
    type: source.type === 'sublimation' ? 'sublimation' : 'silk',
    process: source.type === 'sublimation' ? 'SUBLIMAÇÃO' : 'SILK',
    pantonesEnabled: true,
    printerId: String(source.printerId || 'cores-digitais').slice(0, 100),
    placement: String(source.placement || '').slice(0, 100),
    colors,
    imageData,
    createdAt: now,
    updatedAt: now,
  };
  for (const field of TEXT_FIELDS) {
    (ficha as unknown as Record<string, unknown>)[field] = String(source[field] || '').slice(0, field === 'observations' ? 1500 : 100);
  }
  return { ficha, missingColors };
}
