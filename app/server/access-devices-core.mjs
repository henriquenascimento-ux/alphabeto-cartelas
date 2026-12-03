export const ACTIVE_WINDOW_MS = 120_000;
export const DEVICE_PAGE_SIZE = 25;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export class DeviceAccessError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const clean = (value, max = 80) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
const normalized = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const isDeviceId = value => typeof value === 'string' && uuid.test(value);
export const isDeviceToken = value => typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);
const fields = 'id, display_name, kind, browser, os, model, mode, first_seen, last_seen';
function publicDevice(row, now) {
  return { id: row.id, name: row.display_name, kind: row.kind, browser: row.browser,
    os: row.os, model: row.model, mode: row.mode, firstSeen: Number(row.first_seen),
    lastSeen: Number(row.last_seen), active: Number(row.last_seen) >= now - ACTIVE_WINDOW_MS };
}
export async function recordPresence(db, input, now = Date.now()) {
  if (!input || !isDeviceId(input.id) || !isDeviceToken(input.token)) throw new DeviceAccessError('Identificação do dispositivo inválida.');
  const kind = ['phone', 'tablet', 'computer'].includes(input.kind) ? input.kind : 'unknown';
  const browser = clean(input.browser) || 'Não informado', os = clean(input.os) || 'Não informado';
  const model = clean(input.model), mode = input.mode === 'installed' ? 'installed' : 'browser';
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.token)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const result = await db.prepare(`INSERT INTO access_devices
    (id, token_hash, kind, browser, os, model, mode, device_search, first_seen, last_seen)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, browser=excluded.browser,
      os=excluded.os, model=excluded.model, mode=excluded.mode, device_search=excluded.device_search,
      last_seen=MAX(access_devices.last_seen, excluded.last_seen)
    WHERE access_devices.token_hash=excluded.token_hash`)
    .bind(input.id, hash, kind, browser, os, model, mode, normalized([kind, browser, os, model].join(' ')), now, now).run();
  if (!result.meta?.changes) throw new DeviceAccessError('Identificação do dispositivo recusada.', 403);
}
export async function renameDevice(db, id, name) {
  if (!isDeviceId(id) || typeof name !== 'string' || name.length > 80) throw new DeviceAccessError('Use um apelido de até 80 caracteres.');
  const cleaned = clean(name);
  const result = await db.prepare('UPDATE access_devices SET display_name=?, name_search=? WHERE id=?').bind(cleaned, normalized(cleaned), id).run();
  if (!result.meta?.changes) throw new DeviceAccessError('Dispositivo não encontrado.', 404);
}
export async function listDevices(db, params = new URLSearchParams(), now = Date.now()) {
  const args = [], conditions = [];
  const q = normalized(clean(params.get('q')));
  if (q) { conditions.push("(name_search || ' ' || device_search) LIKE ? ESCAPE '\\'"); args.push('%' + q.replace(/[\\%_]/g, char => '\\' + char) + '%'); }
  if (params.get('status') === 'active') { conditions.push('last_seen >= ?'); args.push(now - ACTIVE_WINDOW_MS); }
  const where = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
  const count = await db.prepare('SELECT COUNT(*) AS total FROM access_devices' + where).bind(...args).first();
  const total = Number(count?.total || 0);
  const page = Math.max(1, Math.min(Math.ceil(total / DEVICE_PAGE_SIZE) || 1, Math.floor(Number(params.get('page'))) || 1));
  const rows = await db.prepare(`SELECT ${fields} FROM access_devices${where} ORDER BY last_seen DESC, id LIMIT ? OFFSET ?`).bind(...args, DEVICE_PAGE_SIZE, (page - 1) * DEVICE_PAGE_SIZE).all();
  const stats = await db.prepare(`SELECT COUNT(*) AS devices, COALESCE(SUM(last_seen >= ?), 0) AS active,
    COALESCE(SUM(kind IN ('phone','tablet')), 0) AS mobile,
    COALESCE(SUM(kind='computer'), 0) AS computers FROM access_devices`).bind(now - ACTIVE_WINDOW_MS).first();
  return { items: rows.results.map(row => publicDevice(row, now)), total, page, pageSize: DEVICE_PAGE_SIZE,
    stats: { devices: Number(stats.devices), active: Number(stats.active), mobile: Number(stats.mobile), computers: Number(stats.computers) }, asOf: now };
}
