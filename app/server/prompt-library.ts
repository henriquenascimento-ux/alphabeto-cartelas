export interface LibraryPrompt {
  id: string; title: string; group: string; category: string; style: string;
  description: string; tags: string[]; prompt: string; negative: string;
  notes: string; favorite: boolean; createdAt: number; updatedAt: number;
}
const text = (value: unknown, limit: number): value is string => typeof value === 'string' && value.length <= limit;
const time = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 8.64e15;
export function parsePromptLibrary(value: unknown): LibraryPrompt[] {
  if (!Array.isArray(value) || value.length > 5000) throw new Error('A biblioteca precisa conter até 5.000 prompts.');
  const ids = new Set<string>();
  return value.map((row, index) => {
    if (!row || typeof row !== 'object' || Array.isArray(row) || !text(row.id, 160) || !row.id.trim() || /[\u0000-\u001f]/.test(row.id) || ids.has(row.id) || !text(row.title, 160) || !row.title.trim() || !text(row.prompt, 120000) || !row.prompt.trim()) throw new Error(`Confira o nome e o texto do prompt ${index + 1}. Não use identificadores repetidos.`);
    ids.add(row.id);
    const group = row.group ?? 'Texturas e ilustrações'; const category = row.category ?? 'Pintura manual';
    const style = row.style ?? ''; const description = row.description ?? '';
    const negative = row.negative ?? ''; const notes = row.notes ?? ''; const tags = row.tags ?? [];
    if (!text(group, 160) || !group.trim() || !text(category, 160) || !category.trim() || !text(style, 1000) || !text(description, 12000) || !text(negative, 120000) || !text(notes, 120000) || !Array.isArray(tags) || tags.length > 100 || tags.some(tag => !text(tag, 100) || !tag.trim()) || row.favorite != null && typeof row.favorite !== 'boolean' || row.createdAt != null && !time(row.createdAt) || row.updatedAt != null && !time(row.updatedAt)) throw new Error(`Confira os campos do prompt ${index + 1}.`);
    const createdAt = row.createdAt ?? 0;
    return { id: row.id, title: row.title, group, category, style, description, tags: [...tags], prompt: row.prompt, negative, notes, favorite: row.favorite ?? false, createdAt, updatedAt: row.updatedAt ?? createdAt };
  });
}
