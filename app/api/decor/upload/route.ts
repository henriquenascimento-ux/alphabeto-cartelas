import { hasValidEditSession, isSameOriginMutation } from "@/app/server/edit-session";
import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";
import { cleanSharedText, getSharedStorage, sharedJson } from "@/app/server/shared-storage";

export const dynamic = "force-dynamic";

const DATA_IMAGE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/i;
const MAXIMUM_BYTES = 8 * 1024 * 1024;

async function mayEdit(request: Request): Promise<boolean> {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  return Boolean(
    EDIT_SESSION_SECRET && (await hasValidEditSession(request, EDIT_SESSION_SECRET)),
  );
}

function safeFileName(value: unknown): string {
  return (
    cleanSharedText(value, 180)
      .replace(/[\\/:*?"<>|]/g, "-")
      .replace(/^\.+/, "") || "elemento.png"
  );
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return sharedJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!(await mayEdit(request))) {
    return sharedJson({ ok: false, code: "edit_session_required" }, 401);
  }
  let body: { filename?: unknown; fileData?: unknown };
  try {
    body = (await request.json()) as { filename?: unknown; fileData?: unknown };
  } catch {
    return sharedJson({ ok: false, code: "invalid_request" }, 400);
  }
  const match = typeof body.fileData === "string" ? body.fileData.match(DATA_IMAGE) : null;
  if (!match || match[2].length > Math.ceil((MAXIMUM_BYTES * 4) / 3) + 8) {
    return sharedJson({ ok: false, code: "invalid_image" }, 400);
  }
  const binary = atob(match[2]);
  if (!binary.length || binary.length > MAXIMUM_BYTES) {
    return sharedJson({ ok: false, code: "image_too_large" }, 413);
  }
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const kind = match[1].toLowerCase();
  const extension = kind === "jpeg" ? "jpg" : kind;
  const contentType = kind === "jpeg" ? "image/jpeg" : `image/${kind}`;
  const filename = safeFileName(body.filename);
  const key = `decor/uploads/${crypto.randomUUID()}.${extension}`;

  try {
    const { bucket } = getSharedStorage();
    await bucket.put(key, bytes, {
      httpMetadata: { contentType },
      customMetadata: { kind: "decor", fileName: filename },
    });
    return sharedJson(
      {
        ok: true,
        filename,
        url: `/api/decor/file?key=${encodeURIComponent(key)}`,
      },
      201,
    );
  } catch (error) {
    console.error("Decor upload failed", error);
    return sharedJson({ ok: false, code: "decor_upload_unavailable" }, 503);
  }
}
