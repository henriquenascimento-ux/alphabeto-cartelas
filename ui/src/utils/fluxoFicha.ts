import { FLUXO_MODEL_IMAGES } from './fluxoFichaModelAssets';

export const FLUXO_STAGES = ['Estilo', 'Desenho', 'Modelagem', 'Piloto', 'Aprovada'] as const;
export type FluxoStage = typeof FLUXO_STAGES[number];
export interface FluxoFields {
  reference: string; relatedReference: string; description: string; section: string;
  grade: string; sizes: string; collection: string; suggestedPrice: string;
  preCostPrice: string; finalPrice: string; coordinate: string; map: string;
  fabric: string; stylist: string; designer: string; patternMaker: string; pilotMaker: string;
  construction: string; artwork: string; theme: string; backgroundColor1: string;
  backgroundColor2: string; category: string;
}
export interface FluxoColor { color: string; quantity: string; values: string[]; }
export interface FluxoMaterial { item: string; code: string; color: string; quantity: string; unit: string; placement: string; }
export interface FluxoMeasurement { point: string; tolerance: string; values: Record<string, string>; }
export interface FluxoPhoto { src: string | null; caption: string; }
export interface FluxoFicha {
  version: 1; stage: FluxoStage; fields: FluxoFields;
  colorParts: string[]; colors: FluxoColor[];
  drawings: { layout: 'two' | 'full'; front: string | null; back: string | null };
  photos: FluxoPhoto[]; materials: FluxoMaterial[]; measurements: FluxoMeasurement[];
  productionNotes: string;
}

export function createFluxoFicha(): FluxoFicha {
  return {
    version: 1, stage: 'Estilo',
    fields: {
      reference: '', relatedReference: '', description: '', section: '', grade: '1500',
      sizes: '2-4-6-8-10-12', collection: '', suggestedPrice: '', preCostPrice: '', finalPrice: '',
      coordinate: '', map: '', fabric: '', stylist: '', designer: '', patternMaker: '', pilotMaker: '',
      construction: '', artwork: '', theme: '', backgroundColor1: '', backgroundColor2: '', category: '',
    },
    colorParts: ['Peça'], colors: [{ color: 'Cores', quantity: '100%', values: [''] }],
    drawings: { layout: 'two', front: null, back: null }, photos: [], materials: [], measurements: [], productionNotes: '',
  };
}

export function fluxoSizes(value: string): string[] {
  return [...new Set(value.split(/[\s,;·/\-]+/).map(size => size.trim()).filter(Boolean))];
}
export function normalizeFluxoReference(value: string): string { return value.trim().toUpperCase(); }
const modelImages = new Set<string>(FLUXO_MODEL_IMAGES);
export function fluxoStoredImageKey(src: string): string | null {
  if (!src.startsWith('/api/fichas/file?key=')) return null;
  try {
    const url = new URL(src, 'https://alpha.invalid');
    if ([...url.searchParams.keys()].length !== 1 || url.hash) return null;
    const key = url.searchParams.get('key') ?? '';
    return /^fichas\/fluxo\/fluxo-[a-z0-9-]{4,64}\/[a-f0-9]{24}\.(png|jpg|webp)$/i.test(key) ? key : null;
  } catch { return null; }
}
export function isFluxoModelImage(src: string): boolean { return modelImages.has(src); }
export function isFluxoImageSource(src: unknown): src is string {
  return typeof src === 'string' && src.length <= 14 * 1024 * 1024 && (
    isFluxoModelImage(src) || Boolean(fluxoStoredImageKey(src)) ||
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src)
  );
}
export function fluxoImageSources(project: FluxoFicha): string[] {
  return [project.drawings.front, project.drawings.back, ...project.photos.map(photo => photo.src)].filter((src): src is string => Boolean(src));
}

const invalid = () => new Error('O arquivo não é uma ficha FLUXO FICHA válida.');
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}
function string(value: unknown, limit = 240): string {
  if (typeof value !== 'string' || value.length > limit || value.includes('\0')) throw invalid();
  return value;
}
function array(value: unknown, max: number, min = 0): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw invalid();
  return value;
}
function image(value: unknown): string | null {
  if (value === null) return null;
  if (!isFluxoImageSource(value)) throw new Error('A ficha contém uma imagem inválida. Use imagens incorporadas ou salvas pelo site.');
  return value;
}
export function parseFluxoFicha(value: unknown): FluxoFicha {
  const input = object(value);
  if (input.version !== 1 || !FLUXO_STAGES.includes(input.stage as FluxoStage)) throw invalid();
  const result = createFluxoFicha(); result.stage = input.stage as FluxoStage;
  const fields = object(input.fields);
  for (const key of Object.keys(result.fields) as (keyof FluxoFields)[]) {
    result.fields[key] = string(fields[key], ['construction', 'artwork'].includes(key) ? 12000 : ['reference', 'relatedReference'].includes(key) ? 80 : 400);
  }
  if (fluxoSizes(result.fields.sizes).length > 24 || fluxoSizes(result.fields.sizes).some(size => size.length > 40)) throw invalid();
  result.colorParts = array(input.colorParts, 6, 1).map(part => string(part, 80));
  result.colors = array(input.colors, 30).map(value => {
    const row = object(value); const values = array(row.values, 6);
    if (values.length !== result.colorParts.length) throw invalid();
    return { color: string(row.color, 120), quantity: string(row.quantity, 40), values: values.map(value => string(value, 240)) };
  });
  const drawings = object(input.drawings);
  if (!['two', 'full'].includes(drawings.layout as string)) throw invalid();
  result.drawings = { layout: drawings.layout as 'two' | 'full', front: image(drawings.front), back: image(drawings.back) };
  result.photos = array(input.photos, 40).map(value => { const row = object(value); return { src: image(row.src), caption: string(row.caption, 400) }; });
  result.materials = array(input.materials, 80).map(value => {
    const row = object(value);
    return { item: string(row.item), code: string(row.code, 80), color: string(row.color, 120), quantity: string(row.quantity, 40), unit: string(row.unit, 40), placement: string(row.placement) };
  });
  result.measurements = array(input.measurements, 80).map(value => {
    const row = object(value); const values = object(row.values); const keys = Object.keys(values);
    if (keys.length > 24 || keys.some(key => !/^[\p{L}\p{N} ._-]{1,40}$/u.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key))) throw invalid();
    return { point: string(row.point), tolerance: string(row.tolerance, 40), values: Object.fromEntries(keys.map(key => [key, string(values[key], 40)])) };
  });
  if (new Set([...fluxoSizes(result.fields.sizes), ...result.measurements.flatMap(row => Object.keys(row.values))]).size > 24) throw new Error('Use no máximo 24 tamanhos na tabela de medidas.');
  result.productionNotes = string(input.productionNotes, 12000);
  return result;
}

export function changeFluxoColorParts(project: FluxoFicha, parts: string[]): FluxoFicha {
  if (parts.length < 1 || parts.length > 6) return project;
  return { ...project, colorParts: parts, colors: project.colors.map(row => ({ ...row, values: parts.map((_, index) => row.values[index] ?? '') })) };
}
export function removeFluxoColorPart(project: FluxoFicha, index: number): FluxoFicha {
  if (project.colorParts.length === 1) return project;
  return { ...project, colorParts: project.colorParts.filter((_, i) => i !== index), colors: project.colors.map(row => ({ ...row, values: row.values.filter((_, i) => i !== index) })) };
}
