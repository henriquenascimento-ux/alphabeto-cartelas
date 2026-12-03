import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';

export const dynamic = 'force-dynamic';
export async function GET(request: Request): Promise<Response> {
  const key = new URL(request.url).searchParams.get('key') || '';
  if (!/^tendencias\/[a-f0-9]{24}\.(png|jpg|webp)$/.test(key)) return new Response('Imagem inválida', { status: 400 });
  try {
    const { bucket } = getSharedStorage(); const object = await bucket.get(key);
    if (!object) return new Response('Imagem não encontrada', { status: 404 });
    const headers = new Headers(); object.writeHttpMetadata(headers);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable'); headers.set('ETag', object.httpEtag); headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(object.body, { headers });
  } catch (error) { console.error('Tendencias image read failed', error); return new Response('Imagem indisponível', { status: 503 }); }
}
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET || !await hasValidEditSession(request, EDIT_SESSION_SECRET)) return sharedJson({ ok: false, message: 'Libere a edição para salvar no site.' }, 401);
  if (Number(request.headers.get('content-length')) > 11 * 1024 * 1024) return sharedJson({ ok: false, message: 'Use uma imagem de até 10 MB.' }, 413);
  try {
    const data = await request.formData(); const image = data.get('image');
    if (!(image instanceof Blob)) return sharedJson({ ok: false, message: 'Imagem inválida.' }, 400);
    if (!image.size || image.size > 10 * 1024 * 1024) return sharedJson({ ok: false, message: 'Use uma imagem de até 10 MB.' }, 413);
    const bytes = new Uint8Array(await image.arrayBuffer()); let type: string, ext: string;
    if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10 && bytes.length > 24) { type = 'image/png'; ext = 'png'; }
    else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) { type = 'image/jpeg'; ext = 'jpg'; }
    else if (new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP') { type = 'image/webp'; ext = 'webp'; }
    else return sharedJson({ ok: false, message: 'Use uma imagem PNG, JPG ou WEBP válida.' }, 400);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); const hash = [...digest].slice(0, 12).map(value => value.toString(16).padStart(2, '0')).join('');
    const key = `tendencias/${hash}.${ext}`; const { bucket } = getSharedStorage();
    if (!await bucket.head(key)) await bucket.put(key, bytes, { httpMetadata: { contentType: type }, customMetadata: { kind: 'tendencias-image' } });
    return sharedJson({ ok: true, url: `/api/tendencias/assets?key=${encodeURIComponent(key)}` });
  } catch (error) { console.error('Tendencias image upload failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar a imagem. Tente novamente.' }, 503); }
}
