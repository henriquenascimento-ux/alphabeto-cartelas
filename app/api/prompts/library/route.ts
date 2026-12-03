import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';
import { parsePromptLibrary } from '@/app/server/prompt-library';
import seeds from '@/app/data/prompt-library.json';

export const dynamic = 'force-dynamic';
const KEY = 'prompts:library:v1';
const LEGACY_ROWS = "SELECT key, payload_json, updated_at FROM shared_site_state WHERE key LIKE 'prompt:%' ORDER BY key";
const validStamp = (value: unknown): value is string => typeof value === 'string' && value.length < 40 && Number.isFinite(Date.parse(value));
type LegacyRow = { key: string; payload_json: string; updated_at: string };
export async function GET(): Promise<Response> {
  try {
    const { db } = getSharedStorage();
    const row = await db.prepare('SELECT payload_json, updated_at FROM shared_site_state WHERE key = ?').bind(KEY).first<{ payload_json: string; updated_at: string }>();
    if (row) return sharedJson({ ok: true, entries: parsePromptLibrary(JSON.parse(row.payload_json)), updatedAt: row.updated_at, legacyRevision: null });
    const legacy = await db.prepare(LEGACY_ROWS).all<LegacyRow>();
    const entries = parsePromptLibrary(seeds);
    for (const old of legacy.results) {
      const data = JSON.parse(old.payload_json); const id = old.key.slice('prompt:'.length);
      if (entries.some(prompt => prompt.id === id)) continue;
      entries.push(...parsePromptLibrary([{ id, title: data.title, group: 'Prompts da equipe', category: data.category || 'Outros', prompt: data.text, createdAt: Date.parse(old.updated_at), updatedAt: Date.parse(old.updated_at) }]));
    }
    return sharedJson({ ok: true, entries, updatedAt: null, legacyRevision: JSON.stringify(legacy.results.map(old => [old.key, old.updated_at])) });
  } catch (error) { console.error('Prompt library read failed', error); return sharedJson({ ok: false, message: 'Não foi possível carregar a biblioteca de prompts. Reabra o menu para tentar novamente.' }, 503); }
}
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET || !await hasValidEditSession(request, EDIT_SESSION_SECRET)) return sharedJson({ ok: false, message: 'Libere a edição do site para salvar os prompts.' }, 401);
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 1800000) return sharedJson({ ok: false, message: 'A biblioteca ficou muito grande para este salvamento. Exporte uma cópia e reduza o conteúdo.' }, 413);
    const body = JSON.parse(raw);
    if (!body || body.expectedUpdatedAt != null && !validStamp(body.expectedUpdatedAt) || body.expectedUpdatedAt == null && (typeof body.legacyRevision !== 'string' || body.legacyRevision.length > 500000)) return sharedJson({ ok: false, message: 'Reabra a biblioteca antes de salvar.' }, 400);
    let entries;
    try { entries = parsePromptLibrary(body.entries); } catch (error) { return sharedJson({ ok: false, message: error instanceof Error ? error.message : 'Biblioteca inválida.' }, 400); }
    const stamp = new Date(Math.max(Date.now(), body.expectedUpdatedAt ? Date.parse(body.expectedUpdatedAt) + 1 : 0)).toISOString();
    const { db } = getSharedStorage(); const payload = JSON.stringify(entries);
    if (new TextEncoder().encode(payload).byteLength > 1800000) return sharedJson({ ok: false, message: 'A biblioteca ficou muito grande para este salvamento. Exporte uma cópia e reduza o conteúdo.' }, 413);
    const result = body.expectedUpdatedAt
      ? await db.prepare('UPDATE shared_site_state SET payload_json = ?, updated_at = ? WHERE key = ? AND updated_at = ?').bind(payload, stamp, KEY, body.expectedUpdatedAt).run()
      : await db.prepare("INSERT INTO shared_site_state (key, payload_json, updated_at) SELECT ?, ?, ? WHERE ? = (SELECT json_group_array(json_array(key, updated_at)) FROM (SELECT key, updated_at FROM shared_site_state WHERE key LIKE 'prompt:%' ORDER BY key)) ON CONFLICT(key) DO NOTHING").bind(KEY, payload, stamp, body.legacyRevision).run();
    return result.meta.changes ? sharedJson({ ok: true, entries, updatedAt: stamp, legacyRevision: null }) : sharedJson({ ok: false, message: 'A biblioteca mudou em outro computador. O conteúdo aberto foi mantido. Copie seu rascunho e reabra o menu para carregar a versão atual.' }, 409);
  } catch (error) { if (error instanceof SyntaxError) return sharedJson({ ok: false, message: 'Arquivo inválido.' }, 400); console.error('Prompt library save failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar. O conteúdo aberto foi mantido.' }, 503); }
}
