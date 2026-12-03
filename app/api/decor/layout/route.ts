import { hasValidEditSession, isSameOriginMutation } from "@/app/server/edit-session";
import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";
import { cleanSharedText, getSharedStorage, sharedJson } from "@/app/server/shared-storage";

export const dynamic = "force-dynamic";

const STATE_KEY = "decor-layout";

async function mayEdit(request: Request): Promise<boolean> {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  return Boolean(
    EDIT_SESSION_SECRET && (await hasValidEditSession(request, EDIT_SESSION_SECRET)),
  );
}

function boundedNumber(value: unknown, minimum: number, maximum: number, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
}

function sanitizeLayout(value: unknown): Record<string, unknown>[] | null {
  if (!Array.isArray(value) || value.length > 80) return null;
  const layout: Record<string, unknown>[] = [];
  for (const rawItem of value) {
    if (!rawItem || typeof rawItem !== "object") return null;
    const item = rawItem as Record<string, unknown>;
    const id = cleanSharedText(item.id, 100);
    const name = cleanSharedText(item.name, 100);
    const filename = cleanSharedText(item.filename, 180);
    const suppliedSrc = cleanSharedText(item.src, 700);
    const src = suppliedSrc.startsWith("/api/decor/file?key=") ? suppliedSrc : "";
    if (!id || !name || !filename) return null;
    layout.push({
      id,
      name,
      filename,
      src,
      alt: cleanSharedText(item.alt, 180),
      xPercent: boundedNumber(item.xPercent, 0, 95, 40),
      yPercent: boundedNumber(item.yPercent, 0, 95, 30),
      widthPx: boundedNumber(item.widthPx, 40, 500, 130),
      rotationDeg: boundedNumber(item.rotationDeg, -180, 180, 0),
      opacity: boundedNumber(item.opacity, 0.1, 1, 1),
      isFlipped: Boolean(item.isFlipped),
      zIndex: Math.trunc(boundedNumber(item.zIndex, 0, 100, 10)),
      visible: item.visible !== false,
    });
  }
  return layout;
}

export async function GET(): Promise<Response> {
  try {
    const { db } = getSharedStorage();
    const row = await db
      .prepare("SELECT payload_json, updated_at FROM shared_site_state WHERE key = ? LIMIT 1")
      .bind(STATE_KEY)
      .first<{ payload_json: string; updated_at: string }>();
    if (!row) return sharedJson({ ok: true, layout: null, enabled: true, updatedAt: null });
    const parsed = JSON.parse(row.payload_json) as unknown;
    const payload = Array.isArray(parsed)
      ? { layout: parsed, enabled: true }
      : (parsed as { layout?: unknown; enabled?: unknown });
    const layout = sanitizeLayout(payload?.layout);
    return sharedJson({
      ok: true,
      layout: layout ?? [],
      enabled: payload?.enabled !== false,
      updatedAt: row.updated_at,
    });
  } catch (error) {
    console.error("Decor layout read failed", error);
    return sharedJson({ ok: false, code: "decor_layout_unavailable" }, 503);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return sharedJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!(await mayEdit(request))) {
    return sharedJson({ ok: false, code: "edit_session_required" }, 401);
  }
  let body: { layout?: unknown; enabled?: unknown };
  try {
    body = (await request.json()) as { layout?: unknown; enabled?: unknown };
  } catch {
    return sharedJson({ ok: false, code: "invalid_request" }, 400);
  }
  const layout = sanitizeLayout(body.layout);
  if (!layout) return sharedJson({ ok: false, code: "invalid_decor_layout" }, 400);

  try {
    const { db } = getSharedStorage();
    const updatedAt = new Date().toISOString();
    const payloadJson = JSON.stringify({ layout, enabled: body.enabled !== false });
    await db
      .prepare(
        `INSERT INTO shared_site_state (key, payload_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`,
      )
      .bind(STATE_KEY, payloadJson, updatedAt)
      .run();
    return sharedJson({ ok: true, layout, enabled: body.enabled !== false, updatedAt });
  } catch (error) {
    console.error("Decor layout save failed", error);
    return sharedJson({ ok: false, code: "decor_layout_unavailable" }, 503);
  }
}
