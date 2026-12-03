import { unzipSync } from 'fflate';

export const MAXIMUM_PREVIEW_BYTES = 8 * 1024 * 1024;
const MAXIMUM_EXPANDED_BYTES = 12 * 1024 * 1024;
const MAXIMUM_FILES = 200;
const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  webp: 'image/webp', gif: 'image/gif', ico: 'image/x-icon',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf',
};

export class PreviewError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}

export function previewPath(name: string): string | null {
  const path = name.replace(/\\/g, '/');
  if (!path || path.length > 500 || /[\u0000-\u001f\u007f:?#]/.test(path) || path.startsWith('/')) return null;
  if (path.split('/').some(part => !part || part === '.' || part === '..')) return null;
  return path;
}

export function previewMime(path: string): string | null {
  return TYPES[path.split('.').pop()?.toLowerCase() ?? ''] ?? null;
}

// The preview has its own sandbox policy. CEP-only policies and bridge scripts
// would prevent the same index from running outside an Adobe host.
function browserHtml(bytes: Uint8Array): Uint8Array {
  let html = new TextDecoder().decode(bytes)
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, '')
    .replace(/<script\b[^>]*src\s*=\s*["'][^"']*\bCSInterface\.js["'][^>]*>\s*<\/script\s*>/gi, '');
  const bootstrap = '<script src="/extension-previews/browser.js"></script>';
  html = /<head\b[^>]*>/i.test(html) ? html.replace(/<head\b[^>]*>/i, head => `${head}${bootstrap}`) : `${bootstrap}${html}`;
  return new TextEncoder().encode(html);
}

export async function preparePreview(file: File): Promise<{ index: string; files: { path: string; bytes: Uint8Array; type: string }[] }> {
  if (!file.size) throw new PreviewError('preview_required');
  if (file.size > MAXIMUM_PREVIEW_BYTES) throw new PreviewError('preview_too_large', 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let entries: Record<string, Uint8Array>;
  if (/\.html?$/i.test(file.name)) {
    entries = { 'index.html': bytes };
  } else if (/\.zip$/i.test(file.name)) {
    let count = 0, expandedSize = 0;
    try {
      entries = unzipSync(bytes, { filter: entry => {
        if (++count > MAXIMUM_FILES) throw new PreviewError('preview_too_many_files');
        const path = previewPath(entry.name.replace(/\/$/, ''));
        if (!path) throw new PreviewError('preview_invalid_path');
        if (entry.name.endsWith('/') || path.startsWith('__MACOSX/') || !previewMime(path)) return false;
        expandedSize += entry.originalSize;
        if (expandedSize > MAXIMUM_EXPANDED_BYTES) throw new PreviewError('preview_too_large', 413);
        return true;
      } });
    } catch (error) {
      if (error instanceof PreviewError) throw error;
      throw new PreviewError('preview_invalid_zip');
    }
  } else {
    throw new PreviewError('preview_invalid_type');
  }
  const files = Object.entries(entries).map(([name, content]) => {
    const path = previewPath(name);
    if (!path) throw new PreviewError('preview_invalid_path');
    const type = previewMime(path);
    if (!type) throw new PreviewError('preview_invalid_type');
    return { path, bytes: type.startsWith('text/html') ? browserHtml(content) : content, type };
  });
  if (files.reduce((sum, file) => sum + file.bytes.byteLength, 0) > MAXIMUM_EXPANDED_BYTES) {
    throw new PreviewError('preview_too_large', 413);
  }
  const indices = files.filter(file => /(^|\/)index\.html?$/i.test(file.path))
    .sort((a, b) => a.path.split('/').length - b.path.split('/').length || a.path.localeCompare(b.path));
  if (!indices.length) throw new PreviewError('preview_index_required');
  return { index: indices[0].path, files };
}

export async function deletePreview(bucket: R2Bucket, prefix: string | null): Promise<void> {
  if (!prefix) return;
  let cursor: string | undefined;
  do {
    const objects = await bucket.list({ prefix, ...(cursor ? { cursor } : {}) });
    if (objects.objects.length) await bucket.delete(objects.objects.map(object => object.key));
    cursor = objects.truncated ? objects.cursor : undefined;
  } while (cursor);
}

export async function storePreview(bucket: R2Bucket, id: string, prepared: Awaited<ReturnType<typeof preparePreview>>) {
  const prefix = `download-previews/${id}/${crypto.randomUUID()}/`;
  try {
    for (const file of prepared.files) {
      await bucket.put(`${prefix}${file.path}`, file.bytes, { httpMetadata: { contentType: file.type } });
    }
    return { prefix, index: prepared.index };
  } catch (error) {
    await deletePreview(bucket, prefix).catch(cleanup => console.error('Preview upload cleanup failed', cleanup));
    throw error;
  }
}

export function previewUrl(id: string, prefix: string | null, index: string | null): string | null {
  if (!prefix || !index) return null;
  const revision = prefix.split('/').filter(Boolean).pop();
  return `/api/downloads/preview/${id}/${index.split('/').map(encodeURIComponent).join('/')}?v=${revision}`;
}
