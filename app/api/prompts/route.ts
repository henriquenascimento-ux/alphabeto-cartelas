import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';

export const dynamic = 'force-dynamic';
const PREFIX = 'prompt:';
const LIBRARY_KEY = 'prompts:library:v1';
const migratedMessage = 'A biblioteca de prompts foi atualizada. Recarregue o site ou reabra o menu Prompts antes de editar.';
const validId = (value: unknown): value is string => typeof value === 'string' && /^prompt-[a-z0-9-]{4,64}$/i.test(value);
const validStamp = (value: unknown): value is string => typeof value === 'string' && value.length < 40 && Number.isFinite(Date.parse(value));
async function mayEdit(request: Request) {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  return EDIT_SESSION_SECRET && await hasValidEditSession(request, EDIT_SESSION_SECRET) ? null : sharedJson({ ok: false, message: 'Libere a edição para alterar os prompts.' }, 401);
}
export async function GET(): Promise<Response> {
  try {
    const { db } = getSharedStorage();
    const rows = await db.prepare("SELECT key, payload_json, updated_at FROM shared_site_state WHERE key LIKE 'prompt:%' ORDER BY updated_at DESC LIMIT 500").all<{ key: string; payload_json: string; updated_at: string }>();
    return sharedJson({ ok: true, entries: rows.results.map((row: { key: string; payload_json: string; updated_at: string }) => ({ ...JSON.parse(row.payload_json), id: row.key.slice(PREFIX.length), updatedAt: row.updated_at })) });
  } catch (error) { console.error('Prompts read failed', error); return sharedJson({ ok: false, message: 'Não foi possível carregar os prompts.' }, 503); }
}
export async function POST(request: Request): Promise<Response> {
  const denied = await mayEdit(request); if (denied) return denied;
  try {
    const raw = await request.text(); if (raw.length > 50000) return sharedJson({ ok: false, message: 'O prompt excede o limite.' }, 413);
    const body = JSON.parse(raw);
    if (!body || !validId(body.id) || typeof body.title !== 'string' || !body.title.trim() || body.title.length > 150 || typeof body.category !== 'string' || body.category.length > 100 || typeof body.text !== 'string' || !body.text.trim() || body.text.length > 12000 || body.expectedUpdatedAt != null && !validStamp(body.expectedUpdatedAt)) return sharedJson({ ok: false, message: 'Preencha o título e o texto do prompt.' }, 400);
    const { db } = getSharedStorage();
    const stamp = new Date(Math.max(Date.now(), body.expectedUpdatedAt ? Date.parse(body.expectedUpdatedAt) + 1 : 0)).toISOString();
    const data = { title: body.title.trim(), category: body.category.trim(), text: body.text.trim() }; const payload = JSON.stringify(data); const key = PREFIX + body.id;
    const result = body.expectedUpdatedAt
      ? await db.prepare('UPDATE shared_site_state SET payload_json = ?, updated_at = ? WHERE key = ? AND updated_at = ? AND NOT EXISTS (SELECT 1 FROM shared_site_state WHERE key = ?)').bind(payload, stamp, key, body.expectedUpdatedAt, LIBRARY_KEY).run()
      : await db.prepare('INSERT INTO shared_site_state (key, payload_json, updated_at) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM shared_site_state WHERE key = ?) ON CONFLICT(key) DO NOTHING').bind(key, payload, stamp, LIBRARY_KEY).run();
    if (!result.meta.changes && await db.prepare('SELECT 1 FROM shared_site_state WHERE key = ?').bind(LIBRARY_KEY).first()) return sharedJson({ ok: false, message: migratedMessage }, 409);
    return result.meta.changes ? sharedJson({ ok: true, entry: { id: body.id, ...data, updatedAt: stamp } }) : sharedJson({ ok: false, message: 'Este prompt mudou em outro computador. Atualize a lista antes de editar.' }, 409);
  } catch (error) { if (error instanceof SyntaxError) return sharedJson({ ok: false, message: 'Dados inválidos.' }, 400); console.error('Prompt save failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar o prompt.' }, 503); }
}
export async function DELETE(request: Request): Promise<Response> {
  const denied = await mayEdit(request); if (denied) return denied;
  const url = new URL(request.url); const id = url.searchParams.get('id'); const stamp = url.searchParams.get('updatedAt');
  if (!validId(id) || !validStamp(stamp)) return sharedJson({ ok: false, message: 'Prompt inválido.' }, 400);
  try {
    const { db } = getSharedStorage();
    const result = await db.prepare('DELETE FROM shared_site_state WHERE key = ? AND updated_at = ? AND NOT EXISTS (SELECT 1 FROM shared_site_state WHERE key = ?)').bind(PREFIX + id, stamp, LIBRARY_KEY).run();
    if (!result.meta.changes && await db.prepare('SELECT 1 FROM shared_site_state WHERE key = ?').bind(LIBRARY_KEY).first()) return sharedJson({ ok: false, message: migratedMessage }, 409);
    return result.meta.changes ? sharedJson({ ok: true }) : sharedJson({ ok: false, message: 'Este prompt foi alterado ou excluído. Atualize a lista.' }, 409);
  } catch (error) { console.error('Prompt delete failed', error); return sharedJson({ ok: false, message: 'Não foi possível excluir o prompt.' }, 503); }
}
