import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getVerifiedEditSessionExpiry, isSameOriginMutation } from '@/app/server/edit-session';
import { allowChatRequest } from '@/app/server/chat';
import { DeviceAccessError, listDevices, recordPresence, renameDevice } from '@/app/server/access-devices-core.mjs';
export const dynamic = 'force-dynamic';
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
function database() {
  const { DB } = getAlphaCartelasRuntimeEnv();
  if (!DB) throw new Error('Device storage unavailable');
  return DB;
}
async function requireAdmin(request: Request, mutation = false): Promise<Response | { expiresAt: number }> {
  if (mutation && !isSameOriginMutation(request)) return json({ ok: false, message: 'Solicitação de outra origem recusada.' }, 403);
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  const expiresAt = EDIT_SESSION_SECRET ? await getVerifiedEditSessionExpiry(request, EDIT_SESSION_SECRET) : null;
  if (!expiresAt) return json({ ok: false, message: 'Entre na administração para consultar os dispositivos.' }, 401);
  return { expiresAt };
}
function failure(error: unknown) {
  if (error instanceof DeviceAccessError) return json({ ok: false, message: error.message }, error.status);
  console.error('Device access request failed', error);
  return json({ ok: false, message: 'Não foi possível atualizar os dispositivos. Tente novamente.' }, 503);
}
async function boundedJson(request: Request): Promise<Record<string, unknown>> {
  const reader = request.body?.getReader();
  if (!reader) throw new DeviceAccessError('Solicitação inválida.');
  const decoder = new TextDecoder(); let text = '', bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) { await reader.cancel(); throw new DeviceAccessError('Solicitação muito grande.', 413); }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally { reader.releaseLock(); }
  let data;
  try { data = JSON.parse(text); } catch { throw new DeviceAccessError('Solicitação inválida.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new DeviceAccessError('Solicitação inválida.');
  return data;
}
export async function GET(request: Request): Promise<Response> {
  const forbidden = await requireAdmin(request); if (forbidden instanceof Response) return forbidden;
  try { return json({ ok: true, sessionExpiresAt: forbidden.expiresAt, ...await listDevices(database(), new URL(request.url).searchParams) }); } catch (error) { return failure(error); }
}
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return json({ ok: false }, 403);
  if (!allowChatRequest(request, 'device-presence', 60, 60_000)) return json({ ok: false }, 429);
  try { await recordPresence(database(), await boundedJson(request)); return json({ ok: true }, 202); } catch (error) { return failure(error); }
}
export async function PATCH(request: Request): Promise<Response> {
  const forbidden = await requireAdmin(request, true); if (forbidden instanceof Response) return forbidden;
  try { const input = await boundedJson(request); await renameDevice(database(), input.id, input.name); return json({ ok: true }); } catch (error) { return failure(error); }
}
