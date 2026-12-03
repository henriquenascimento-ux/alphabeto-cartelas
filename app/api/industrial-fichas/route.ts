import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';
import { industrialImageSources, parseIndustrialProject, isStoredIndustrialImage, SIZE_GROUPS, type IndustrialProject } from '@/ui/src/utils/industrialFicha';

export const dynamic = 'force-dynamic';
const PREFIX = 'industrial-ficha:';
const VALID_ID = /^industrial-[a-z0-9-]{4,64}$/i;
type Row = { key: string; payload_json: string; updated_at: string };

async function mayEdit(request: Request) {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  return Boolean(EDIT_SESSION_SECRET && await hasValidEditSession(request, EDIT_SESSION_SECRET));
}
function metadata(project: IndustrialProject) {
  const group = project.active_group; const fields = project.groups[group].fields_by_page[SIZE_GROUPS[group][0]];
  const other = project.groups[group === 'numeric' ? 'letter' : 'numeric'];
  const images = [...(project.imported_pdf?.pages.map(page => page.image) || []), ...Object.values(project.groups[group].sizes), project.groups[group].rapport, ...Object.values(other.sizes), other.rapport];
  return { reference: fields.reference, title: fields.description, previewUrl: images.find(src => src && isStoredIndustrialImage(src)) || null };
}
function entry(row: Row) {
  const payload = JSON.parse(row.payload_json);
  return { id: row.key.slice(PREFIX.length), ...payload, updatedAt: row.updated_at };
}
export async function GET(request: Request): Promise<Response> {
  const id = new URL(request.url).searchParams.get('id');
  if (id && !VALID_ID.test(id)) return sharedJson({ ok: false, message: 'Ficha inválida.' }, 400);
  try {
    const { db } = getSharedStorage();
    if (id) {
      const row = await db.prepare('SELECT key, payload_json, updated_at FROM shared_site_state WHERE key = ?').bind(PREFIX + id).first<Row>();
      return row ? sharedJson({ ok: true, entry: entry(row) }) : sharedJson({ ok: false, message: 'Ficha não encontrada.' }, 404);
    }
    const rows = await db.prepare("SELECT key, payload_json, updated_at FROM shared_site_state WHERE key LIKE 'industrial-ficha:%' ORDER BY updated_at DESC LIMIT 500").all<Row>();
    const entries = [];
    for (const row of rows.results) {
      try { const saved = entry(row); entries.push({ id: saved.id, ...metadata(parseIndustrialProject(saved.project)), updatedAt: saved.updatedAt }); }
      catch { console.error('Invalid industrial ficha record', row.key); }
    }
    return sharedJson({ ok: true, entries });
  } catch (error) { console.error('Industrial ficha read failed', error); return sharedJson({ ok: false, message: 'Não foi possível carregar as fichas salvas.' }, 503); }
}
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  if (!await mayEdit(request)) return sharedJson({ ok: false, message: 'Libere a edição para salvar no site.' }, 401);
  if (Number(request.headers.get('content-length')) > 512 * 1024) return sharedJson({ ok: false, message: 'Ficha grande demais.' }, 413);
  let body: Record<string, unknown>; let project: IndustrialProject;
  try {
    const text = await request.text(); if (new TextEncoder().encode(text).length > 512 * 1024) return sharedJson({ ok: false, message: 'Ficha grande demais.' }, 413);
    body = JSON.parse(text);
    if (!body || typeof body !== 'object' || typeof body.id !== 'string' || !VALID_ID.test(body.id)) return sharedJson({ ok: false, message: 'Ficha inválida.' }, 400);
    project = parseIndustrialProject(body.project);
    if (body.expectedUpdatedAt != null && (typeof body.expectedUpdatedAt !== 'string' || body.expectedUpdatedAt.length > 40 || !Number.isFinite(Date.parse(body.expectedUpdatedAt)))) return sharedJson({ ok: false, message: 'Versão da ficha inválida.' }, 400);
  } catch { return sharedJson({ ok: false, message: 'O arquivo de ficha possui dados inválidos.' }, 400); }
  try {
    const { db, bucket } = getSharedStorage();
    const images = new Set<string>();
    for (const src of industrialImageSources(project)) {
      if (!isStoredIndustrialImage(src)) return sharedJson({ ok: false, message: 'Salve as imagens antes de salvar a ficha.' }, 400);
      images.add(new URL(src, request.url).searchParams.get('key')!);
    }
    const assets = await Promise.all([...images].map(key => bucket.head(key)));
    if (assets.some((asset: unknown) => !asset)) return sharedJson({ ok: false, message: 'Uma imagem da ficha está indisponível. Importe-a novamente.' }, 400);
    const expected = body.expectedUpdatedAt as string | null | undefined;
    const updatedAt = new Date(Math.max(Date.now(), expected ? Date.parse(expected) + 1 : 0)).toISOString();
    const data = { ...metadata(project), project }; const payload = JSON.stringify(data);
    const result = expected
      ? await db.prepare('UPDATE shared_site_state SET payload_json = ?, updated_at = ? WHERE key = ? AND updated_at = ?').bind(payload, updatedAt, PREFIX + body.id, expected).run()
      : await db.prepare('INSERT INTO shared_site_state (key, payload_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING').bind(PREFIX + body.id, payload, updatedAt).run();
    if (!result.meta.changes) return sharedJson({ ok: false, message: 'Esta ficha foi alterada em outro computador. Baixe sua versão editável e reabra a ficha salva antes de atualizar.' }, 409);
    return sharedJson({ ok: true, entry: { id: body.id, ...data, updatedAt } });
  } catch (error) { console.error('Industrial ficha save failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar. Seus dados continuam na ficha aberta.' }, 503); }
}
export async function DELETE(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  if (!await mayEdit(request)) return sharedJson({ ok: false, message: 'Libere a edição para excluir a ficha.' }, 401);
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!VALID_ID.test(id)) return sharedJson({ ok: false, message: 'Ficha inválida.' }, 400);
  try { const { db } = getSharedStorage(); await db.prepare('DELETE FROM shared_site_state WHERE key = ?').bind(PREFIX + id).run(); return sharedJson({ ok: true }); }
  catch (error) { console.error('Industrial ficha delete failed', error); return sharedJson({ ok: false, message: 'Não foi possível excluir a ficha.' }, 503); }
}
