import type { FichaColor } from '../types';
import type { FluxoFicha, FluxoFields } from './fluxoFicha';

export const FLUXO_FIELD_CHOICES: Partial<Record<keyof FluxoFields, readonly string[]>> = {
  stylist: ['ANA', 'CAROL', 'SAMARA', 'KAREN', 'SIMARA'],
  designer: ['DANIEL', 'RAFAEL', 'LEO', 'HENRIQUE', 'MARCIO', 'MARINA'],
  patternMaker: ['ROSE', 'CIDA'],
  map: ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'],
  sizes: ['2-4-6-8-10-12', 'P-M-G-GG', 'M-G-GG-EX', 'P-M-G'],
};

export interface FluxoColorTarget { row: number; part: number; }

export function applyFluxoCatalogColor(project: FluxoFicha, target: FluxoColorTarget, color: Pick<FichaColor, 'name' | 'reference' | 'paletteTitle'>): FluxoFicha {
  if (!Number.isInteger(target.row) || !Number.isInteger(target.part) || target.row < 0 || target.part < 0
    || !project.colors[target.row] || target.part >= project.colorParts.length) {
    throw new Error('Este componente não está mais na ficha. Abra o seletor novamente.');
  }
  const value = [color.name.trim(), color.reference.trim(), color.paletteTitle?.trim()].filter(Boolean).join(' · ');
  if (!value || value.length > 240 || value.includes('\0')) throw new Error('O nome e a referência da cor devem ter até 240 caracteres.');
  return { ...project, colors: project.colors.map((row, index) => index === target.row
    ? { ...row, values: row.values.map((previous, part) => part === target.part ? value : previous) }
    : row) };
}
