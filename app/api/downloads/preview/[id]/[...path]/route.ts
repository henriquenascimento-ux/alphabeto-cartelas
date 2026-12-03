import { previewMime, previewPath } from '@/app/server/download-preview';
import { getSharedStorage } from '@/app/server/shared-storage';

export const dynamic = 'force-dynamic';
const FILE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, context: { params: Promise<{ id: string; path: string[] }> }): Promise<Response> {
  const { id, path: segments } = await context.params;
  const path = previewPath(segments.join('/'));
  const type = path && previewMime(path);
  if (!FILE_ID.test(id) || !path || !type) return new Response('Prévia não encontrada', { status: 404 });
  try {
    const { db, bucket } = getSharedStorage();
    const row = await db.prepare('SELECT preview_key FROM site_downloads WHERE id = ?')
      .bind(id).first<{ preview_key: string | null }>();
    if (!row?.preview_key) return new Response('Prévia não encontrada', { status: 404 });
    const object = await bucket.get(`${row.preview_key}${path}`);
    if (!object) return new Response('Prévia não encontrada', { status: 404 });
    const origin = new URL(request.url).origin;
    const assets = `${origin}/api/downloads/preview/${id}/`;
    return new Response(object.body, { headers: {
      'Content-Type': type,
      'Content-Length': String(object.size),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `sandbox allow-scripts allow-downloads; default-src 'none'; script-src ${assets} ${origin}/extension-previews/browser.js 'unsafe-inline' 'unsafe-eval' blob:; style-src ${assets} 'unsafe-inline'; img-src ${assets} data: blob:; font-src ${assets} data:; connect-src ${assets}; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'`,
    } });
  } catch (error) {
    console.error('Download preview read failed', error);
    return new Response('Prévia indisponível. Tente novamente.', { status: 503 });
  }
}
