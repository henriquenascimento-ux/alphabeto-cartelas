import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';

export const dynamic = 'force-dynamic';
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET || !await hasValidEditSession(request, EDIT_SESSION_SECRET)) return sharedJson({ ok: false, message: 'Libere a edição para salvar no site.' }, 401);
  if (Number(request.headers.get('content-length')) > 11 * 1024 * 1024) return sharedJson({ ok: false, message: 'Use uma imagem de até 10 MB.' }, 413);
  try {
    const data = await request.formData(); const id = String(data.get('id') ?? ''); const image = data.get('image');
    if (!/^fluxo-[a-z0-9-]{4,64}$/i.test(id) || !(image instanceof Blob)) return sharedJson({ ok: false, message: 'Imagem inválida.' }, 400);
    if (!image.size || image.size > 10 * 1024 * 1024) return sharedJson({ ok: false, message: 'Use uma imagem de até 10 MB.' }, 413);
    const bytes = new Uint8Array(await image.arrayBuffer()); let type: string, ext: string;
    if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10 && bytes.length > 24) { type = 'image/png'; ext = 'png'; }
    else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) { type = 'image/jpeg'; ext = 'jpg'; }
    else if (new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP') { type = 'image/webp'; ext = 'webp'; }
    else return sharedJson({ ok: false, message: 'Use uma imagem PNG, JPG ou WEBP válida.' }, 400);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); const hash = [...digest].slice(0, 12).map(value => value.toString(16).padStart(2, '0')).join('');
    const key = `fichas/fluxo/${id}/${hash}.${ext}`; const { bucket } = getSharedStorage();
    if (!await bucket.head(key)) await bucket.put(key, bytes, { httpMetadata: { contentType: type }, customMetadata: { fichaId: id, kind: 'fluxo-ficha-image' } });
    return sharedJson({ ok: true, url: `/api/fichas/file?key=${encodeURIComponent(key)}` });
  } catch (error) { console.error('Fluxo ficha image upload failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar a imagem. A ficha aberta foi preservada.' }, 503); }
}
