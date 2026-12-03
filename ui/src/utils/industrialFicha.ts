// Adapted from ficha_renderer.py / project_format.py in Encaixe Alpha 1.3.0.
// Source installer SHA-256: 5dc69c12778936653e5474b1664992c8e7b999264a090587a1731840473d085d.
export const SIZE_GROUPS = { numeric: ['2', '4', '6', '8', '10', '12'], letter: ['M', 'G', 'GG', 'EX'] } as const;
export type IndustrialGroupId = keyof typeof SIZE_GROUPS;
export const FABRIC_OPTIONS = ['GALLES', 'SILKY', '1/2 MALHA', 'GRACE', 'POPELINE'];
export const DELIVERY_OPTIONS = ['CAD', 'STRIKE OFF', 'PILOTAGEM', 'PRODUÇÃO'];
export const TECHNIQUE_OPTIONS = ['ROTATIVA', 'DIGITAL', 'SUBLIMAÇÃO', 'SILK SCREEN', 'DTF', 'TRANSFER'];
export interface IndustrialFields {
  client_code: string; development_no: string; reference: string; description: string;
  designer: string; colors: string; observations: string; fabric: string;
  finishing: string; pilot: string; delivery: string; technique: string;
  authorization: string; rapport_label: string;
  fabric_custom: string; delivery_custom: string; technique_custom: string;
}
export interface IndustrialGroup {
  fields_by_page: Record<string, IndustrialFields>;
  sizes: Record<string, string | null>;
  rapport: string | null;
}
export interface IndustrialProject {
  version: 4 | 5;
  active_group: IndustrialGroupId;
  groups: Record<IndustrialGroupId, IndustrialGroup>;
  imported_pdf?: { name: string; pages: { image: string; width: number; height: number }[] };
}
export const MAX_INDUSTRIAL_PDF_PAGES = 40;
export function industrialImageSources(project: IndustrialProject): string[] {
  return [...Object.values(project.groups).flatMap(group => [...Object.values(group.sizes), group.rapport]), ...(project.imported_pdf?.pages.map(page => page.image) || [])].filter((src): src is string => Boolean(src));
}
export function mapIndustrialImages(project: IndustrialProject, transform: (src: string) => string): IndustrialProject {
  const result = structuredClone(project);
  for (const group of Object.values(result.groups)) {
    for (const key of Object.keys(group.sizes)) if (group.sizes[key]) group.sizes[key] = transform(group.sizes[key]!);
    if (group.rapport) group.rapport = transform(group.rapport);
  }
  for (const page of result.imported_pdf?.pages || []) page.image = transform(page.image);
  return result;
}
export const SHARED_INDUSTRIAL_FIELDS: (keyof IndustrialFields)[] = ['reference', 'description', 'fabric', 'fabric_custom', 'finishing', 'pilot', 'delivery', 'delivery_custom', 'technique', 'technique_custom', 'authorization'];
export function industrialPageKeys(group: IndustrialGroupId): string[] { return [...SIZE_GROUPS[group], 'todos', 'rapport']; }
export function printSequence(group: IndustrialGroupId): string[] { return [...SIZE_GROUPS[group], 'todos', 'todos', 'todos', 'rapport', 'rapport', 'rapport']; }
export function defaultIndustrialFields(): IndustrialFields {
  return { client_code: '', development_no: '', reference: '', description: '', designer: 'HENRIQUE', colors: '', observations: '', fabric: '', fabric_custom: '', finishing: 'NÃO', pilot: '', delivery: '', delivery_custom: '', technique: '', technique_custom: '', authorization: '', rapport_label: 'CORRIDO' };
}
export function createIndustrialProject(): IndustrialProject {
  const groups = {} as IndustrialProject['groups'];
  for (const id of Object.keys(SIZE_GROUPS) as IndustrialGroupId[]) {
    groups[id] = { fields_by_page: Object.fromEntries(industrialPageKeys(id).map(key => [key, defaultIndustrialFields()])), sizes: Object.fromEntries(SIZE_GROUPS[id].map(key => [key, null])), rapport: null };
  }
  return { version: 4, active_group: 'numeric', groups };
}
function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} possui um formato inválido.`);
  return value as Record<string, unknown>;
}
export function isStoredIndustrialImage(value: string): boolean {
  if (!value.startsWith('/api/fichas/file?key=')) return false;
  try {
    const key = decodeURIComponent(value.slice('/api/fichas/file?key='.length));
    return /^fichas\/industrial\/[a-z0-9-]{8,80}\/[a-f0-9]{24,64}\.(png|jpg|webp)$/i.test(key);
  } catch { return false; }
}
function normalizedImage(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') throw new Error('Uma imagem da ficha possui um formato inválido.');
  if (isStoredIndustrialImage(value)) return value;
  if (value.length > 14_000_000) throw new Error('Uma imagem da ficha é grande demais. Use uma imagem de até 10 MB.');
  const raw = value.startsWith('data:') ? value.match(/^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/)?.[1] : value;
  if (!raw || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw) || raw.length % 4 !== 0) throw new Error('Uma imagem da ficha está corrompida.');
  let kind: string;
  if (raw.startsWith('iVBORw0KGgo')) kind = 'png';
  else if (raw.startsWith('/9j/')) kind = 'jpeg';
  else if (raw.startsWith('UklGR')) kind = 'webp';
  else throw new Error('Uma imagem da ficha não pôde ser lida. Use PNG, JPG ou WEBP.');
  return `data:image/${kind};base64,${raw}`;
}
function normalizedFields(value: unknown): IndustrialFields {
  const source = object(value, 'Os campos da ficha');
  const fields = defaultIndustrialFields();
  for (const key of Object.keys(fields) as (keyof IndustrialFields)[]) {
    if (source[key] != null) fields[key] = String(source[key]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').slice(0, key === 'observations' || key === 'colors' ? 1500 : 200);
  }
  return fields;
}
export function parseIndustrialProject(input: unknown): IndustrialProject {
  const source = object(input, 'O arquivo de ficha');
  const version = source.version ?? 1;
  if (!Number.isInteger(Number(version)) || Number(version) < 1 || Number(version) > 5 || (Number(version) === 5 && source.imported_pdf == null)) throw new Error('A versão da ficha não é compatível com este editor.');
  const project = createIndustrialProject();
  const groups = source.groups === undefined ? null : object(source.groups, 'A lista de grupos');
  for (const id of Object.keys(SIZE_GROUPS) as IndustrialGroupId[]) {
    if (!groups && id === 'letter') continue;
    const raw = groups ? object(groups[id] ?? {}, 'O grupo da ficha') : source;
    const sizes = object(raw.sizes ?? {}, 'A lista de imagens');
    const fieldsByPage = raw.fields_by_page == null ? null : object(raw.fields_by_page, 'Os campos por página');
    for (const page of industrialPageKeys(id)) project.groups[id].fields_by_page[page] = normalizedFields(fieldsByPage?.[page] ?? raw.fields ?? {});
    for (const size of SIZE_GROUPS[id]) project.groups[id].sizes[size] = normalizedImage(sizes[size]);
    project.groups[id].rapport = normalizedImage(raw.rapport);
    const master = project.groups[id].fields_by_page[SIZE_GROUPS[id][0]];
    for (const fields of Object.values(project.groups[id].fields_by_page)) for (const field of SHARED_INDUSTRIAL_FIELDS) fields[field] = master[field];
  }
  project.active_group = source.active_group === 'letter' ? 'letter' : 'numeric';
  if (source.imported_pdf != null) {
    const pdf = object(source.imported_pdf, 'O PDF importado');
    if (!Array.isArray(pdf.pages) || !pdf.pages.length || pdf.pages.length > MAX_INDUSTRIAL_PDF_PAGES) throw new Error(`Use um PDF com 1 a ${MAX_INDUSTRIAL_PDF_PAGES} páginas.`);
    let total = 0;
    const pages = pdf.pages.map(value => {
      const page = object(value, 'A página do PDF');
      if (typeof page.width !== 'number' || typeof page.height !== 'number' || !Number.isFinite(page.width) || !Number.isFinite(page.height) || page.width < 1 || page.height < 1 || page.width > 14400 || page.height > 14400) throw new Error('Uma página do PDF possui dimensões inválidas.');
      const image = normalizedImage(page.image);
      if (!image) throw new Error('Uma página do PDF está sem imagem.');
      total += image.length;
      if (total > 90_000_000) throw new Error('O PDF convertido é grande demais. Importe menos páginas por arquivo.');
      return { image, width: page.width, height: page.height };
    });
    project.imported_pdf = { name: String(pdf.name || 'Ficha importada.pdf').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 200), pages };
    // Older desktop/site readers must reject this document instead of silently
    // discarding its PDF pages and opening an empty version-4 template.
    project.version = 5;
  }
  return project;
}
export function updateIndustrialField(project: IndustrialProject, group: IndustrialGroupId, page: string, key: keyof IndustrialFields, value: string): IndustrialProject {
  if (!industrialPageKeys(group).includes(page)) throw new Error('Página de ficha inválida.');
  const updated = structuredClone(project);
  if (SHARED_INDUSTRIAL_FIELDS.includes(key)) for (const fields of Object.values(updated.groups[group].fields_by_page)) fields[key] = value;
  else updated.groups[group].fields_by_page[page][key] = value;
  return updated;
}
export function copyIndustrialFields(project: IndustrialProject, group: IndustrialGroupId, page: string): IndustrialProject {
  const updated = structuredClone(project);
  for (const key of industrialPageKeys(group)) updated.groups[group].fields_by_page[key] = { ...project.groups[group].fields_by_page[page] };
  return updated;
}
export function desktopIndustrialPayload(project: IndustrialProject): IndustrialProject {
  const payload = mapIndustrialImages(project, value => {
    if (!value.startsWith('data:image/png;base64,')) throw new Error('Carregue cada imagem em PNG antes de salvar a ficha editável.');
    return value.split(',')[1];
  });
  if (payload.imported_pdf) payload.version = 5;
  return payload;
}
