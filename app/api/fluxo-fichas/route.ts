import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';
import { parseFluxoFicha, fluxoImageSources, fluxoStoredImageKey, isFluxoModelImage, normalizeFluxoReference, type FluxoFicha } from '@/ui/src/utils/fluxoFicha';

export const dynamic = 'force-dynamic';
const PREFIX = 'fluxo-ficha:';
const VALID_ID = /^fluxo-[a-z0-9-]{4,64}$/i;
type Row = { key: string; payload_json: string; updated_at: string };
async function mayEdit(request: Request) {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  return Boolean(EDIT_SESSION_SECRET && await hasValidEditSession(request, EDIT_SESSION_SECRET));
}
function metadata(project: FluxoFicha) {
  return { reference: project.fields.reference, referenceKey: normalizeFluxoReference(project.fields.reference), title: project.fields.description, collection: project.fields.collection, stage: project.stage };
}
function entry(row: Row) { return { id: row.key.slice(PREFIX.length), ...JSON.parse(row.payload_json), updatedAt: row.updated_at }; }
function validStamp(value: unknown): value is string { return typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value)); }

export async function GET(request: Request): Promise<Response> {
  const id = new URL(request.url).searchParams.get('id');
  if (id && !VALID_ID.test(id)) return sharedJson({ ok: false, message: 'Referência inválida.' }, 400);
  try {
    const { db } = getSharedStorage();
    if (id) {
      const row = await db.prepare('SELECT key, payload_json, updated_at FROM shared_site_state WHERE key = ?').bind(PREFIX + id).first<Row>();
      return row ? sharedJson({ ok: true, entry: entry(row) }) : sharedJson({ ok: false, message: 'Ficha não encontrada.' }, 404);
    }
    const rows = await db.prepare("SELECT key, payload_json, updated_at FROM shared_site_state WHERE key LIKE 'fluxo-ficha:%' ORDER BY updated_at DESC LIMIT 1000").all<Row>();
    const entries = [];
    for (const row of rows.results) {
      try { const record = entry(row); entries.push({ id: record.id, reference: record.reference, title: record.title, collection: record.collection, stage: record.stage, updatedAt: record.updatedAt }); }
      catch { console.error('Invalid fluxo ficha record', row.key); }
    }
    return sharedJson({ ok: true, entries });
  } catch (error) { console.error('Fluxo ficha read failed', error); return sharedJson({ ok: false, message: 'Não foi possível carregar as referências salvas. Você pode continuar criando e baixar a ficha.' }, 503); }
}
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  if (!await mayEdit(request)) return sharedJson({ ok: false, message: 'Libere a edição para salvar no site.' }, 401);
  if (Number(request.headers.get('content-length')) > 150_000) return sharedJson({ ok: false, message: 'A ficha excede o limite de dados. Reduza os textos ou tabelas.' }, 413);
  let body: Record<string, unknown>; let project: FluxoFicha;
  try {
    const text = await request.text(); if (text.length > 150_000) return sharedJson({ ok: false, message: 'A ficha excede o limite de dados.' }, 413);
    body = JSON.parse(text);
    if (!body || typeof body !== 'object' || typeof body.id !== 'string' || !VALID_ID.test(body.id)) return sharedJson({ ok: false, message: 'Ficha inválida.' }, 400);
    project = parseFluxoFicha(body.project); project.fields.reference = project.fields.reference.trim();
    if (!project.fields.reference) return sharedJson({ ok: false, message: 'Preencha a referência da peça.' }, 400);
    if (body.expectedUpdatedAt != null && !validStamp(body.expectedUpdatedAt)) return sharedJson({ ok: false, message: 'Versão da ficha inválida.' }, 400);
  } catch (error) { return sharedJson({ ok: false, message: error instanceof Error ? error.message : 'Os dados da ficha são inválidos.' }, 400); }
  try {
    const { db, bucket } = getSharedStorage(); const keys = new Set<string>();
    for (const src of fluxoImageSources(project)) {
      if (isFluxoModelImage(src)) continue;
      const key = fluxoStoredImageKey(src);
      if (!key) return sharedJson({ ok: false, message: 'Salve as imagens antes de salvar a ficha.' }, 400);
      keys.add(key);
    }
    const assets = await Promise.all([...keys].map(key => bucket.head(key)));
    if (assets.some((asset: unknown) => !asset)) return sharedJson({ ok: false, message: 'Uma imagem está indisponível. Importe-a novamente.' }, 400);
    const expected = body.expectedUpdatedAt as string | null | undefined;
    const updatedAt = new Date(Math.max(Date.now(), expected ? Date.parse(expected) + 1 : 0)).toISOString();
    const key = PREFIX + body.id;
    const previous = await db.prepare("SELECT json_extract(payload_json, '$.createdAt') AS created_at, updated_at FROM shared_site_state WHERE key = ?").bind(key).first<{ created_at: string | null; updated_at: string }>();
    const data = { ...metadata(project), project, createdAt: previous?.created_at || previous?.updated_at || updatedAt }; const payload = JSON.stringify(data);
    const result = expected
      ? await db.prepare("UPDATE shared_site_state SET payload_json = ?, updated_at = ? WHERE key = ? AND updated_at = ? AND NOT EXISTS (SELECT 1 FROM shared_site_state WHERE key LIKE 'fluxo-ficha:%' AND key <> ? AND json_extract(payload_json, '$.referenceKey') = ?)").bind(payload, updatedAt, key, expected, key, data.referenceKey).run()
      : await db.prepare("INSERT INTO shared_site_state (key, payload_json, updated_at) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM shared_site_state WHERE key LIKE 'fluxo-ficha:%' AND json_extract(payload_json, '$.referenceKey') = ?) ON CONFLICT(key) DO NOTHING").bind(key, payload, updatedAt, data.referenceKey).run();
    if (!result.meta.changes) {
      const duplicate = await db.prepare("SELECT key FROM shared_site_state WHERE key LIKE 'fluxo-ficha:%' AND key <> ? AND json_extract(payload_json, '$.referenceKey') = ? LIMIT 1").bind(key, data.referenceKey).first();
      return sharedJson({ ok: false, message: duplicate ? 'Esta referência já tem uma ficha salva. Abra a ficha existente ou use outra referência.' : 'Esta ficha foi alterada em outro computador. Baixe sua versão editável e reabra a ficha salva antes de atualizar.' }, 409);
    }
    return sharedJson({ ok: true, entry: { id: body.id, ...data, updatedAt } });
  } catch (error) { console.error('Fluxo ficha save failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar no site. A ficha aberta foi preservada; baixe o arquivo editável para guardar uma cópia.' }, 503); }
}
export async function DELETE(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  if (!await mayEdit(request)) return sharedJson({ ok: false, message: 'Libere a edição para excluir a ficha.' }, 401);
  const url = new URL(request.url); const id = url.searchParams.get('id') ?? ''; const stamp = url.searchParams.get('updatedAt');
  if (!VALID_ID.test(id) || !validStamp(stamp)) return sharedJson({ ok: false, message: 'Referência ou versão inválida.' }, 400);
  try {
    const { db } = getSharedStorage();
    const result = await db.prepare('DELETE FROM shared_site_state WHERE key = ? AND updated_at = ?').bind(PREFIX + id, stamp).run();
    if (!result.meta.changes) return sharedJson({ ok: false, message: 'Esta ficha foi alterada ou excluída em outro computador. Reabra a versão salva antes de excluir.' }, 409);
    return sharedJson({ ok: true });
  } catch (error) { console.error('Fluxo ficha delete failed', error); return sharedJson({ ok: false, message: 'Não foi possível excluir a ficha.' }, 503); }
}
