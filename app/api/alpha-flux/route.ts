import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';
import { defaultAlphaConfig, parseAlphaConfig, createWorkflow, toAlphaCard, applyWorkflowAction, type AlphaCard, type AlphaConfig, type Workflow } from '@/ui/src/alphaFlux/workflow';

export const dynamic = 'force-dynamic';
const CONFIG_KEY = 'alpha-flux-config';
const PREFIX = 'alpha-flux:';
const VALID_ID = /^fluxo-[a-z0-9-]{4,64}$/i;
type Row = { key: string; payload_json: string; updated_at: string };
type CardRow = {
  key: string; updated_at: string; fields_json: string; drawings_json: string | null;
  source_created_at: string | null;
  state_updated_at: string | null; sector_id: string | null; status: Workflow['status'] | null;
  favorite: number; rank: number | null; entered_at: string | null; created_at: string | null; issues_json: string | null;
};
function validStamp(value: unknown): value is string { return typeof value === 'string' && value.length < 40 && Number.isFinite(Date.parse(value)); }
async function configuration(db: ReturnType<typeof getSharedStorage>['db']): Promise<{ config: AlphaConfig; updatedAt: string | null }> {
  const row = await db.prepare('SELECT payload_json, updated_at FROM shared_site_state WHERE key = ?').bind(CONFIG_KEY).first<Row>();
  return row ? { config: parseAlphaConfig(JSON.parse(row.payload_json)), updatedAt: row.updated_at } : { config: defaultAlphaConfig(), updatedAt: null };
}
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const id = params.get('id');
  if (id && !VALID_ID.test(id)) return sharedJson({ ok: false, message: 'Referência inválida.' }, 400);
  try {
    const { db } = getSharedStorage(); const { config, updatedAt } = await configuration(db);
    if (params.get('report') === '1') {
      const before = params.get('before') || new Date().toISOString();
      const cursor = params.get('cursor') || '';
      const [date, movementId] = cursor.split('|');
      if (!validStamp(before) || cursor && (!validStamp(date) || !/^[a-z0-9-]{1,80}$/i.test(movementId || ''))) return sharedJson({ ok: false, message: 'Página do relatório inválida.' }, 400);
      const after = cursor ? " AND (json_extract(j.value, '$.dtSaida'), json_extract(j.value, '$.id')) > (?, ?)" : '';
      const rows = await db.prepare(`SELECT j.value AS movement FROM shared_site_state w
        JOIN shared_site_state f ON f.key = 'fluxo-ficha:' || substr(w.key, 12)
        JOIN json_each(w.payload_json, '$.movements') j
        WHERE w.key LIKE 'alpha-flux:%' AND json_extract(j.value, '$.dtSaida') <= ?${after}
        ORDER BY json_extract(j.value, '$.dtSaida'), json_extract(j.value, '$.id') LIMIT 1001`).bind(before, ...(cursor ? [date, movementId] : [])).all<{ movement: string }>();
      const movements = rows.results.slice(0, 1000).map((row: { movement: string }) => JSON.parse(row.movement));
      const last = movements[movements.length - 1];
      return sharedJson({ ok: true, movements, before, nextCursor: rows.results.length > 1000 && last ? `${last.dtSaida}|${last.id}` : null });
    }
    if (id) {
      const source = await db.prepare("SELECT key, json_extract(payload_json, '$.reference') AS reference, COALESCE(json_extract(payload_json, '$.createdAt'), updated_at) AS created_at FROM shared_site_state WHERE key = ?").bind('fluxo-ficha:' + id).first<{ reference: string; created_at: string }>();
      if (!source) return sharedJson({ ok: false, message: 'Esta ficha foi excluída.' }, 404);
      const row = await db.prepare('SELECT payload_json, updated_at FROM shared_site_state WHERE key = ?').bind(PREFIX + id).first<Row>();
      return sharedJson({ ok: true, state: row ? JSON.parse(row.payload_json) : createWorkflow(config, source.created_at), updatedAt: row?.updated_at || null });
    }
    // Project only fields and drawings: full image galleries and long histories stay out of the board response.
    const rows = await db.prepare(`SELECT f.key, f.updated_at,
      json_extract(f.payload_json, '$.project.fields') AS fields_json,
      json_extract(f.payload_json, '$.project.drawings') AS drawings_json,
      json_extract(f.payload_json, '$.createdAt') AS source_created_at,
      w.updated_at AS state_updated_at,
      json_extract(w.payload_json, '$.sectorId') AS sector_id,
      json_extract(w.payload_json, '$.status') AS status,
      json_extract(w.payload_json, '$.favorite') AS favorite,
      json_extract(w.payload_json, '$.rank') AS rank,
      json_extract(w.payload_json, '$.enteredAt') AS entered_at,
      json_extract(w.payload_json, '$.createdAt') AS created_at,
      json_extract(w.payload_json, '$.contratempos') AS issues_json
      FROM shared_site_state f LEFT JOIN shared_site_state w ON w.key = 'alpha-flux:' || substr(f.key, 13)
      WHERE f.key LIKE 'fluxo-ficha:%' ORDER BY f.updated_at DESC LIMIT 1000`).all<CardRow>();
    const entries = rows.results.map((row: CardRow) => {
      const state = createWorkflow(config, row.source_created_at || row.updated_at);
      if (row.state_updated_at) Object.assign(state, { sectorId: row.sector_id, status: row.status, favorite: Boolean(row.favorite), rank: row.rank, enteredAt: row.entered_at, createdAt: row.created_at, contratempos: JSON.parse(row.issues_json || '[]') });
      return { ...toAlphaCard({ id: row.key.slice(12), fields: JSON.parse(row.fields_json), drawings: row.drawings_json ? JSON.parse(row.drawings_json) : undefined, updatedAt: row.updated_at }, state, config), stateUpdatedAt: row.state_updated_at, sourceUpdatedAt: row.updated_at, rank: state.rank };
    }).sort((a: AlphaCard, b: AlphaCard) => a.rank - b.rank || a.id.localeCompare(b.id));
    return sharedJson({ ok: true, entries, config, configUpdatedAt: updatedAt });
  } catch (error) { console.error('Alpha Flux read failed', error); return sharedJson({ ok: false, message: 'Não foi possível carregar o Alpha Flux. Tente novamente.' }, 503); }
}
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET || !await hasValidEditSession(request, EDIT_SESSION_SECRET)) return sharedJson({ ok: false, message: 'Libere a edição para alterar o fluxo.' }, 401);
  try {
    const raw = await request.text(); if (raw.length > 100000) return sharedJson({ ok: false, message: 'Os dados excedem o limite.' }, 413);
    const body = JSON.parse(raw);
    if (!body || typeof body !== 'object' || body.expectedUpdatedAt != null && !validStamp(body.expectedUpdatedAt)) return sharedJson({ ok: false, message: 'Dados inválidos.' }, 400);
    const { db } = getSharedStorage(); const current = await configuration(db);
    const stamp = new Date(Math.max(Date.now(), body.expectedUpdatedAt ? Date.parse(body.expectedUpdatedAt) + 1 : 0)).toISOString();
    if (body.type === 'config') {
      let config: AlphaConfig;
      try { config = parseAlphaConfig(body.config); } catch (error) { return sharedJson({ ok: false, message: (error as Error).message }, 400); }
      const removed = current.config.sectors.filter(s => !config.sectors.some(next => next.id === s.id)).map(s => s.id);
      if (removed.length) {
        const occupied = await db.prepare(`SELECT COALESCE(json_extract(w.payload_json, '$.sectorId'), ?) AS sector_id
          FROM shared_site_state f LEFT JOIN shared_site_state w ON w.key = 'alpha-flux:' || substr(f.key, 13)
          WHERE f.key LIKE 'fluxo-ficha:%'`).bind('pre_ficha').all<{ sector_id: string }>();
        if (occupied.results.some((row: { sector_id: string }) => removed.includes(row.sector_id))) return sharedJson({ ok: false, message: 'Mova os cards desta coluna antes de excluí-la.' }, 409);
      }
      const payload = JSON.stringify(config);
      // Recheck inside the write so a simultaneous movement cannot orphan a card.
      const unoccupied = removed.length ? ` AND NOT EXISTS (SELECT 1 FROM shared_site_state f LEFT JOIN shared_site_state w ON w.key = 'alpha-flux:' || substr(f.key, 13) WHERE f.key LIKE 'fluxo-ficha:%' AND COALESCE(json_extract(w.payload_json, '$.sectorId'), ?) IN (${removed.map(() => '?').join(',')}))` : '';
      const extra = removed.length ? ['pre_ficha', ...removed] : [];
      const result = body.expectedUpdatedAt
        ? await db.prepare(`UPDATE shared_site_state SET payload_json = ?, updated_at = ? WHERE key = ? AND updated_at = ?${unoccupied}`).bind(payload, stamp, CONFIG_KEY, body.expectedUpdatedAt, ...extra).run()
        : await db.prepare(`INSERT INTO shared_site_state (key, payload_json, updated_at) SELECT ?, ?, ? WHERE 1 = 1${unoccupied} ON CONFLICT(key) DO NOTHING`).bind(CONFIG_KEY, payload, stamp, ...extra).run();
      return result.meta.changes ? sharedJson({ ok: true, config, updatedAt: stamp }) : sharedJson({ ok: false, message: 'A configuração mudou em outro computador. Atualize o quadro.' }, 409);
    }
    if (typeof body.id !== 'string' || !VALID_ID.test(body.id) || !body.action || typeof body.action !== 'object') return sharedJson({ ok: false, message: 'Referência ou ação inválida.' }, 400);
    const actor = current.config.users.find(u => u.id === body.actorId);
    if (!actor) return sharedJson({ ok: false, message: 'Selecione um funcionário cadastrado.' }, 400);
    const source = await db.prepare("SELECT json_extract(payload_json, '$.reference') AS reference, COALESCE(json_extract(payload_json, '$.createdAt'), updated_at) AS created_at FROM shared_site_state WHERE key = ?").bind('fluxo-ficha:' + body.id).first<{ reference: string; created_at: string }>();
    if (!source) return sharedJson({ ok: false, message: 'Esta ficha foi excluída.' }, 404);
    const row = await db.prepare('SELECT payload_json, updated_at FROM shared_site_state WHERE key = ?').bind(PREFIX + body.id).first<Row>();
    if ((row?.updated_at || null) !== (body.expectedUpdatedAt || null)) return sharedJson({ ok: false, message: 'Este card mudou em outro computador. Atualize o quadro e tente novamente.' }, 409);
    let state: Workflow;
    try { state = applyWorkflowAction(row ? JSON.parse(row.payload_json) : createWorkflow(current.config, source.created_at), body.action, current.config, actor, body.id, source.reference, stamp); }
    catch (error) { return sharedJson({ ok: false, message: (error as Error).message }, 400); }
    const payload = JSON.stringify(state);
    if (payload.length > 1800000) return sharedJson({ ok: false, message: 'O histórico atingiu o limite. Exporte os registros.' }, 413);
    const conditions = "EXISTS (SELECT 1 FROM shared_site_state WHERE key = ?) AND COALESCE((SELECT updated_at FROM shared_site_state WHERE key = ?), '') = ?";
    const args = ['fluxo-ficha:' + body.id, CONFIG_KEY, current.updatedAt || ''];
    const result = row
      ? await db.prepare(`UPDATE shared_site_state SET payload_json = ?, updated_at = ? WHERE key = ? AND updated_at = ? AND ${conditions}`).bind(payload, stamp, PREFIX + body.id, row.updated_at, ...args).run()
      : await db.prepare(`INSERT INTO shared_site_state (key, payload_json, updated_at) SELECT ?, ?, ? WHERE ${conditions} ON CONFLICT(key) DO NOTHING`).bind(PREFIX + body.id, payload, stamp, ...args).run();
    return result.meta.changes ? sharedJson({ ok: true, state, updatedAt: stamp }) : sharedJson({ ok: false, message: 'O quadro mudou. Atualize antes de tentar novamente.' }, 409);
  } catch (error) {
    if (error instanceof SyntaxError) return sharedJson({ ok: false, message: 'Dados inválidos.' }, 400);
    console.error('Alpha Flux save failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar a alteração. Tente novamente.' }, 503);
  }
}
