import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';
export const dynamic = 'force-dynamic';
const kinds = ['analises', 'moodboards', 'briefings'];
const validStamp = (value: unknown): value is string => typeof value === 'string' && value.length < 40 && Number.isFinite(Date.parse(value));
export async function GET(request: Request): Promise<Response> {
  const kind = new URL(request.url).searchParams.get('kind') || '';
  if (!kinds.includes(kind)) return sharedJson({ ok: false, message: 'Biblioteca inválida.' }, 400);
  try {
    const { db } = getSharedStorage();
    const row = await db.prepare('SELECT payload_json, updated_at FROM shared_site_state WHERE key = ?').bind('tendencias:' + kind).first<{ payload_json: string; updated_at: string }>();
    return sharedJson({ ok: true, entries: row ? JSON.parse(row.payload_json) : null, updatedAt: row?.updated_at || null });
  } catch (error) { console.error('Tendencias read failed', error); return sharedJson({ ok: false, message: 'Não foi possível carregar a biblioteca de tendências.' }, 503); }
}
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET || !await hasValidEditSession(request, EDIT_SESSION_SECRET)) return sharedJson({ ok: false, message: 'Libere a edição para salvar as tendências.' }, 401);
  try {
    const raw = await request.text(); if (raw.length > 1800000) return sharedJson({ ok: false, message: 'Biblioteca muito grande. Exporte e reduza o número de registros.' }, 413);
    const body = JSON.parse(raw);
    if (!body || !kinds.includes(body.kind) || !Array.isArray(body.entries) || body.entries.length > 200 || body.expectedUpdatedAt != null && !validStamp(body.expectedUpdatedAt)) return sharedJson({ ok: false, message: 'Dados inválidos.' }, 400);
    const images = new Set<string>();
    for (const entry of body.entries) {
      if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !/^[a-z0-9-]{1,100}$/i.test(entry.id) || typeof (entry.titulo || entry.nomeEstampa) !== 'string') return sharedJson({ ok: false, message: 'Registro inválido.' }, 400);
      const sources = [entry.imagemUrl, ...(Array.isArray(entry.imagens) ? entry.imagens : [])].filter(Boolean);
      for (const source of sources) {
        if (typeof source !== 'string' || source.length > 1000) return sharedJson({ ok: false, message: 'Salve as imagens antes de guardar a análise.' }, 400);
        if (source.startsWith('/api/tendencias/assets?')) {
          const key = new URL(source, 'https://alpha.test').searchParams.get('key') || '';
          if (!/^tendencias\/[a-f0-9]{24}\.(png|jpg|webp)$/.test(key)) return sharedJson({ ok: false, message: 'Imagem inválida.' }, 400);
          images.add(key);
        } else if (!/^https:\/\//i.test(source)) return sharedJson({ ok: false, message: 'Imagem inválida.' }, 400);
      }
    }
    if (new Set(body.entries.map((entry: { id: string }) => entry.id)).size !== body.entries.length) return sharedJson({ ok: false, message: 'Registros duplicados.' }, 400);
    const { db, bucket } = getSharedStorage();
    const stored = await Promise.all([...images].map(key => bucket.head(key))); if (stored.some((asset: unknown) => !asset)) return sharedJson({ ok: false, message: 'Uma imagem está indisponível. Importe-a novamente.' }, 400);
    const stamp = new Date(Math.max(Date.now(), body.expectedUpdatedAt ? Date.parse(body.expectedUpdatedAt) + 1 : 0)).toISOString();
    const key = 'tendencias:' + body.kind; const payload = JSON.stringify(body.entries);
    const result = body.expectedUpdatedAt
      ? await db.prepare('UPDATE shared_site_state SET payload_json = ?, updated_at = ? WHERE key = ? AND updated_at = ?').bind(payload, stamp, key, body.expectedUpdatedAt).run()
      : await db.prepare('INSERT INTO shared_site_state (key, payload_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING').bind(key, payload, stamp).run();
    return result.meta.changes ? sharedJson({ ok: true, entries: body.entries, updatedAt: stamp }) : sharedJson({ ok: false, message: 'Esta biblioteca mudou em outro computador. Guarde o conteúdo aberto e atualize a tela antes de salvar.' }, 409);
  } catch (error) { if (error instanceof SyntaxError) return sharedJson({ ok: false, message: 'Dados inválidos.' }, 400); console.error('Tendencias save failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar. Os dados abertos foram preservados.' }, 503); }
}
