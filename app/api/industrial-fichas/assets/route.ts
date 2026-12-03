import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage, sharedJson } from '@/app/server/shared-storage';

export const dynamic = 'force-dynamic';
const CHUNK_BYTES = 256 * 1024;
const MAX_BYTES = 10 * 1024 * 1024;
const VALID_ID = /^industrial-[a-z0-9-]{4,64}$/i;
type Upload = { totalBytes: number; parts: number; createdAt: number };
const invalid = () => sharedJson({ ok: false, message: 'Envio de imagem inválido. Tente salvar novamente.' }, 400);
const tooLarge = () => sharedJson({ ok: false, message: 'Use uma imagem de até 10 MB.' }, 413);
const integer = (value: FormDataEntryValue | null) => typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value) ? Number(value) : NaN;

async function storeImage(bucket: ReturnType<typeof getSharedStorage>['bucket'], id: string, bytes: Uint8Array<ArrayBuffer>): Promise<string | null> {
  let type: string, ext: string;
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10 && bytes.length > 24) { type = 'image/png'; ext = 'png'; }
  else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) { type = 'image/jpeg'; ext = 'jpg'; }
  else if (new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP') { type = 'image/webp'; ext = 'webp'; }
  else return null;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hash = [...digest].slice(0, 12).map(value => value.toString(16).padStart(2, '0')).join('');
  const key = `fichas/industrial/${id}/${hash}.${ext}`;
  if (!await bucket.head(key)) await bucket.put(key, bytes, { httpMetadata: { contentType: type }, customMetadata: { fichaId: id, kind: 'industrial-ficha-image' } });
  return `/api/fichas/file?key=${encodeURIComponent(key)}`;
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, message: 'Origem não autorizada.' }, 403);
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET || !await hasValidEditSession(request, EDIT_SESSION_SECRET)) return sharedJson({ ok: false, message: 'Libere a edição para salvar no site.' }, 401);
  if (Number(request.headers.get('content-length')) > 11 * 1024 * 1024) return tooLarge();
  try {
    const data = await request.formData(); const id = String(data.get('id') ?? '');
    if (!VALID_ID.test(id)) return invalid();
    const { bucket } = getSharedStorage(); const action = data.get('action');
    // Older clients may still upload a single image; the editor uses bounded requests.
    if (!action) {
      const image = data.get('image'); if (!(image instanceof Blob)) return invalid();
      if (!image.size || image.size > MAX_BYTES) return tooLarge();
      const url = await storeImage(bucket, id, new Uint8Array(await image.arrayBuffer()));
      return url ? sharedJson({ ok: true, url }) : invalid();
    }
    const uploadId = String(data.get('uploadId') ?? '');
    if (!/^[a-f0-9]{32}$/.test(uploadId) || !['init', 'part', 'complete', 'cancel'].includes(String(action))) return invalid();
    // Staging is outside the prefix served by the public /api/fichas/file endpoint.
    const prefix = `_industrial-upload/${id}/${uploadId}/`; const manifestKey = `${prefix}manifest.json`; const receiptKey = `${prefix}completed.json`;
    const existing = await bucket.get(manifestKey); const upload = existing ? await existing.json<Upload>() : null;
    if (action === 'cancel') {
      await bucket.delete([manifestKey, receiptKey, ...Array.from({ length: MAX_BYTES / CHUNK_BYTES }, (_, index) => `${prefix}part-${index}`)]);
      return sharedJson({ ok: true });
    }
    if (action === 'init') {
      const totalBytes = integer(data.get('totalBytes')); const parts = integer(data.get('parts'));
      if (totalBytes > MAX_BYTES) return tooLarge();
      if (!Number.isSafeInteger(totalBytes) || totalBytes < 1 || parts !== Math.ceil(totalBytes / CHUNK_BYTES)) return invalid();
      if (upload && (upload.totalBytes !== totalBytes || upload.parts !== parts)) return invalid();
      if (!upload) await bucket.put(manifestKey, JSON.stringify({ totalBytes, parts, createdAt: Date.now() } satisfies Upload));
      return sharedJson({ ok: true });
    }
    if (!upload || Date.now() - upload.createdAt > 60 * 60 * 1000) return sharedJson({ ok: false, message: 'O envio da imagem expirou. Salve a ficha novamente.' }, 410);
    const receipt = await bucket.get(receiptKey);
    if (action === 'part') {
      const index = integer(data.get('index')); const image = data.get('image');
      if (image instanceof Blob && image.size > CHUNK_BYTES) return tooLarge();
      if (!Number.isSafeInteger(index) || index < 0 || index >= upload.parts || !(image instanceof Blob)) return invalid();
      const expected = Math.min(CHUNK_BYTES, upload.totalBytes - index * CHUNK_BYTES);
      if (image.size !== expected) return invalid();
      if (!receipt) {
        const key = `${prefix}part-${index}`; const bytes = new Uint8Array(await image.arrayBuffer());
        const existingPart = await bucket.get(key);
        if (existingPart) {
          const previous = new Uint8Array(await existingPart.arrayBuffer());
          if (previous.length !== bytes.length || previous.some((value, offset) => value !== bytes[offset])) return invalid();
        } else await bucket.put(key, bytes);
      }
      return sharedJson({ ok: true });
    }
    if (receipt) return sharedJson({ ok: true, url: (await receipt.json<{ url: string }>()).url });
    const bytes = new Uint8Array(upload.totalBytes);
    for (let index = 0; index < upload.parts; index++) {
      const part = await bucket.get(`${prefix}part-${index}`);
      if (!part) return sharedJson({ ok: false, message: 'Uma parte da imagem não foi recebida. Salve novamente.' }, 409);
      const chunk = new Uint8Array(await part.arrayBuffer());
      if (chunk.length !== Math.min(CHUNK_BYTES, upload.totalBytes - index * CHUNK_BYTES)) return invalid();
      bytes.set(chunk, index * CHUNK_BYTES);
    }
    const url = await storeImage(bucket, id, bytes); if (!url) return invalid();
    // Record completion first so a lost response can safely be retried.
    await bucket.put(receiptKey, JSON.stringify({ url }));
    await bucket.delete(Array.from({ length: upload.parts }, (_, index) => `${prefix}part-${index}`)).catch((error: unknown) => console.error('Industrial upload cleanup failed', error));
    return sharedJson({ ok: true, url });
  } catch (error) { console.error('Industrial ficha image upload failed', error); return sharedJson({ ok: false, message: 'Não foi possível salvar a imagem. Seus dados continuam na ficha aberta. Tente novamente.' }, 503); }
}
