import {
  hasValidEditSession,
  isSameOriginMutation,
} from "@/app/server/edit-session";
import { readCatalogState } from "../../server/catalog-state";
import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";
import { getSharedStorage, sharedJson } from "@/app/server/shared-storage";

export const dynamic = "force-dynamic";

const STATE_KEY = "catalog";
const MAXIMUM_PAYLOAD_LENGTH = 2_000_000;

type SharedCatalogPayload = {
  palettes?: unknown;
  printerProfiles?: unknown;
};

function validPayload(value: unknown): value is SharedCatalogPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as SharedCatalogPayload;
  if (!Array.isArray(payload.palettes) || !Array.isArray(payload.printerProfiles)) {
    return false;
  }
  if (payload.palettes.length < 1 || payload.palettes.length > 100) return false;
  if (payload.printerProfiles.length < 1 || payload.printerProfiles.length > 50) {
    return false;
  }
  let colorCount = 0;
  for (const palette of payload.palettes) {
    if (!palette || typeof palette !== "object") return false;
    const items = (palette as { items?: unknown }).items;
    if (!Array.isArray(items) || items.length > 500) return false;
    colorCount += items.length;
  }
  return colorCount <= 10_000;
}

async function mayEdit(request: Request): Promise<boolean> {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  return Boolean(
    EDIT_SESSION_SECRET &&
      (await hasValidEditSession(request, EDIT_SESSION_SECRET)),
  );
}

export async function GET(): Promise<Response> {
  try {
    return sharedJson({ ok: true, ...(await readCatalogState()) });
  } catch (error) {
    console.error("Shared catalog read failed", error);
    return sharedJson({ ok: false, code: "shared_state_unavailable" }, 503);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return sharedJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!(await mayEdit(request))) {
    return sharedJson({ ok: false, code: "edit_session_required" }, 401);
  }

  let body: { state?: unknown };
  try {
    body = (await request.json()) as { state?: unknown };
  } catch {
    return sharedJson({ ok: false, code: "invalid_request" }, 400);
  }
  if (!validPayload(body.state)) {
    return sharedJson({ ok: false, code: "invalid_shared_state" }, 400);
  }
  const payloadJson = JSON.stringify(body.state);
  if (payloadJson.length > MAXIMUM_PAYLOAD_LENGTH) {
    return sharedJson({ ok: false, code: "shared_state_too_large" }, 413);
  }

  try {
    const { db } = getSharedStorage();
    const updatedAt = new Date().toISOString();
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
    return sharedJson({ ok: true, updatedAt });
  } catch (error) {
    console.error("Shared catalog save failed", error);
    return sharedJson({ ok: false, code: "shared_state_unavailable" }, 503);
  }
}
