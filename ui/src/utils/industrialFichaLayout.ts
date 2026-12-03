import { FABRIC_OPTIONS, DELIVERY_OPTIONS, TECHNIQUE_OPTIONS, type IndustrialFields } from './industrialFicha';

export interface IndustrialChoiceGroup {
  field: keyof IndustrialFields;
  label: string;
  options: readonly string[];
  custom?: 'fabric_custom' | 'delivery_custom' | 'technique_custom';
}

// app.py::_build_ficha_tab: the first row is base / delivery / technique,
// followed by finishing / pilot / authorization directly underneath.
export const INDUSTRIAL_PRODUCTION_GROUPS: IndustrialChoiceGroup[] = [
  { field: 'fabric', label: 'INTENÇÃO DE BASE A ESTAMPAR:', options: FABRIC_OPTIONS, custom: 'fabric_custom' },
  { field: 'delivery', label: 'INTENÇÃO ENTREGA / ETAPA:', options: DELIVERY_OPTIONS, custom: 'delivery_custom' },
  { field: 'technique', label: 'TIPO DE ESTAMPA NA PRODUÇÃO:', options: TECHNIQUE_OPTIONS, custom: 'technique_custom' },
  { field: 'finishing', label: 'COM ACABAMENTO:', options: ['SIM', 'NÃO'] },
  { field: 'pilot', label: 'PILOTO:', options: ['SIM', 'NÃO'] },
  { field: 'authorization', label: 'TERMO DE AUTORIZAÇÃO:', options: ['SIM', 'NÃO'] },
];

export const normalizedIndustrialChoice = (value: string) => value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').trim().toUpperCase();

export function industrialChoiceState(choice: IndustrialChoiceGroup, fields: IndustrialFields) {
  const value = fields[choice.field];
  const options = choice.custom ? [...choice.options, 'OUTROS'] : choice.options;
  const parts = choice.custom ? value.split('|').map(part => part.trim()).filter(Boolean) : [value];
  const matches = parts.map(part => options.find(option => normalizedIndustrialChoice(option) === normalizedIndustrialChoice(part)));
  const recognized = matches.every(Boolean);
  // Older fichas store free text directly in the option field. Only split
  // recognized options, so imported custom text keeps its original content.
  const selected = recognized ? [...new Set(matches as string[])] : choice.custom && value.trim() ? ['OUTROS'] : [];
  const legacyText = choice.custom && !recognized ? value : '';
  return { selected, legacyText, complement: choice.custom ? fields[choice.custom] || legacyText : '' };
}
