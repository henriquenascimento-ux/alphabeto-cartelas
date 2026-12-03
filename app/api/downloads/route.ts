import { hasValidEditSession, isSameOriginMutation } from "@/app/server/edit-session";
import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";
import { cleanSharedText, getSharedStorage, sharedJson } from "@/app/server/shared-storage";
import { deletePreview, MAXIMUM_PREVIEW_BYTES, preparePreview, PreviewError, previewUrl, storePreview } from "@/app/server/download-preview";

export const dynamic = "force-dynamic";
const MAXIMUM_BYTES = 25 * 1024 * 1024;
const FILE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNS = 'id, filename, title, description, version, size, created_at, preview_key, preview_index';

type DownloadRow = {
  id: string;
  filename: string;
  title: string;
  description: string;
  version: string;
  size: number;
  created_at: string;
  preview_key: string | null;
  preview_index: string | null;
};

function downloadFile(row: DownloadRow) {
  return { id: row.id, filename: row.filename, title: row.title, description: row.description,
    version: row.version, size: row.size, createdAt: row.created_at,
    url: `/api/downloads/file?id=${encodeURIComponent(row.id)}`,
    previewUrl: previewUrl(row.id, row.preview_key, row.preview_index) };
}

async function mayEdit(request: Request): Promise<boolean> {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  return Boolean(EDIT_SESSION_SECRET && await hasValidEditSession(request, EDIT_SESSION_SECRET));
}

export async function GET(): Promise<Response> {
  try {
    const { db } = getSharedStorage();
    const { results } = await db.prepare(
      `SELECT ${COLUMNS} FROM site_downloads ORDER BY created_at DESC, id DESC`,
    ).all<DownloadRow>();
    return sharedJson({ ok: true, files: results.map(downloadFile) });
  } catch (error) {
    console.error("Downloads read failed", error);
    return sharedJson({ ok: false, code: "downloads_unavailable" }, 503);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, code: "origin_rejected" }, 403);
  if (!(await mayEdit(request))) return sharedJson({ ok: false, code: "edit_session_required" }, 401);
  if (Number(request.headers.get("content-length")) > MAXIMUM_BYTES + MAXIMUM_PREVIEW_BYTES + 256 * 1024) {
    return sharedJson({ ok: false, code: "file_too_large" }, 413);
  }
  let form: FormData;
  try { form = await request.formData(); }
  catch { return sharedJson({ ok: false, code: "invalid_request" }, 400); }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return sharedJson({ ok: false, code: "file_required" }, 400);
  if (file.size > MAXIMUM_BYTES) return sharedJson({ ok: false, code: "file_too_large" }, 413);

  const filename = cleanSharedText(file.name, 180).replace(/[\\/:*?"<>|]/g, "-").replace(/^\.+/, "") || "arquivo";
  const title = cleanSharedText(form.get("title"), 180) || filename;
  const description = cleanSharedText(form.get("description"), 1200);
  const version = cleanSharedText(form.get("version"), 40);
  const id = crypto.randomUUID();
  const key = `downloads/${id}`;
  try {
    const previewFile = form.get('preview');
    const prepared = previewFile instanceof File ? await preparePreview(previewFile) : null;
    const { db, bucket } = getSharedStorage();
    const preview = prepared ? await storePreview(bucket, id, prepared) : null;
    try {
      // Installers remain attachments; the interface is served independently.
      await bucket.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: "application/octet-stream" } });
      await db.prepare(
        "INSERT INTO site_downloads (id, storage_key, filename, title, description, version, mime_type, size, preview_key, preview_index) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(id, key, filename, title, description, version, "application/octet-stream", file.size, preview?.prefix ?? null, preview?.index ?? null).run();
    } catch (error) {
      await bucket.delete(key).catch((cleanupError: unknown) => console.error("Download upload cleanup failed", cleanupError));
      await deletePreview(bucket, preview?.prefix ?? null).catch(cleanup => console.error('Preview upload cleanup failed', cleanup));
      throw error;
    }
    const row = await db.prepare(
      `SELECT ${COLUMNS} FROM site_downloads WHERE id = ?`,
    ).bind(id).first<DownloadRow>();
    if (!row) throw new Error("Uploaded download metadata is missing");
    return sharedJson({ ok: true, file: downloadFile(row) }, 201);
  } catch (error) {
    if (error instanceof PreviewError) return sharedJson({ ok: false, code: error.code }, error.status);
    console.error("Download upload failed", error);
    return sharedJson({ ok: false, code: "upload_unavailable" }, 503);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, code: 'origin_rejected' }, 403);
  if (!(await mayEdit(request))) return sharedJson({ ok: false, code: 'edit_session_required' }, 401);
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!FILE_ID.test(id)) return sharedJson({ ok: false, code: 'invalid_file' }, 400);
  if (Number(request.headers.get('content-length')) > MAXIMUM_PREVIEW_BYTES + 256 * 1024) {
    return sharedJson({ ok: false, code: 'preview_too_large' }, 413);
  }
  let form: FormData;
  try { form = await request.formData(); }
  catch { return sharedJson({ ok: false, code: 'invalid_request' }, 400); }
  const file = form.get('preview');
  if (!(file instanceof File)) return sharedJson({ ok: false, code: 'preview_required' }, 400);
  try {
    const { db, bucket } = getSharedStorage();
    const existing = await db.prepare('SELECT preview_key FROM site_downloads WHERE id = ?')
      .bind(id).first<{ preview_key: string | null }>();
    if (!existing) return sharedJson({ ok: false, code: 'file_not_found' }, 404);
    const prepared = await preparePreview(file);
    const preview = await storePreview(bucket, id, prepared);
    try {
      const updated = await db.prepare("UPDATE site_downloads SET preview_key = ?, preview_index = ? WHERE id = ? AND COALESCE(preview_key, '') = ?")
        .bind(preview.prefix, preview.index, id, existing.preview_key ?? '').run();
      if (updated.meta.changes !== 1) {
        await deletePreview(bucket, preview.prefix);
        return sharedJson({ ok: false, code: 'preview_changed' }, 409);
      }
    } catch (error) {
      await deletePreview(bucket, preview.prefix).catch(cleanup => console.error('Preview update cleanup failed', cleanup));
      throw error;
    }
    await deletePreview(bucket, existing.preview_key).catch(cleanup => console.error('Previous preview cleanup failed', cleanup));
    const row = await db.prepare(`SELECT ${COLUMNS} FROM site_downloads WHERE id = ?`).bind(id).first<DownloadRow>();
    if (!row) return sharedJson({ ok: false, code: 'file_not_found' }, 404);
    return sharedJson({ ok: true, file: downloadFile(row) });
  } catch (error) {
    if (error instanceof PreviewError) return sharedJson({ ok: false, code: error.code }, error.status);
    console.error('Preview update failed', error);
    return sharedJson({ ok: false, code: 'upload_unavailable' }, 503);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return sharedJson({ ok: false, code: "origin_rejected" }, 403);
  if (!(await mayEdit(request))) return sharedJson({ ok: false, code: "edit_session_required" }, 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!FILE_ID.test(id)) return sharedJson({ ok: false, code: "invalid_file" }, 400);
  try {
    const { db, bucket } = getSharedStorage();
    const row = await db.prepare("SELECT storage_key, preview_key FROM site_downloads WHERE id = ?").bind(id).first<{ storage_key: string; preview_key: string | null }>();
    if (!row) return sharedJson({ ok: false, code: "file_not_found" }, 404);
    await db.prepare("DELETE FROM site_downloads WHERE id = ?").bind(id).run();
    // Removing the metadata immediately removes public access to the bytes.
    await bucket.delete(row.storage_key).catch((error: unknown) => console.error("Download object cleanup failed", error));
    await deletePreview(bucket, row.preview_key).catch(error => console.error('Download preview cleanup failed', error));
    return sharedJson({ ok: true });
  } catch (error) {
    console.error("Download removal failed", error);
    return sharedJson({ ok: false, code: "remove_unavailable" }, 503);
  }
}
