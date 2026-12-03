import {
  hasValidEditSession,
  isSameOriginMutation,
} from "@/app/server/edit-session";
import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";
import {
  cleanSharedText,
  getSharedStorage,
  sharedJson,
} from "@/app/server/shared-storage";

export const dynamic = "force-dynamic";

const FICHA_ID = /^[a-z0-9-]{8,80}$/i;
const DATA_IMAGE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/i;
const MAXIMUM_IMAGE_BYTES = 5 * 1024 * 1024;

type FichaRow = {
  id: string;
  state_json: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type FichaEntry = {
  id: string;
  createdAt: string;
  updatedAt: string;
  state: Record<string, unknown>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizedReferenceCode(value: unknown): string {
  return cleanSharedText(value, 100).toLocaleUpperCase("pt-BR");
}

function fichaReferenceId(id: string, state: Record<string, unknown>): string {
  const supplied = cleanSharedText(state.referenceId, 180);
  if (supplied) return supplied;
  const code = normalizedReferenceCode(state.code);
  return code ? `legacy-reference:${code}` : `legacy-sheet:${id}`;
}

function parsedFichaState(value: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function mayEdit(request: Request): Promise<boolean> {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  return Boolean(
    EDIT_SESSION_SECRET &&
      (await hasValidEditSession(request, EDIT_SESSION_SECRET)),
  );
}

function normalizedHex(value: unknown): string {
  const match = String(value ?? "").match(/^#?([0-9a-f]{6})$/i);
  return match ? `#${match[1].toUpperCase()}` : "#F5F3E9";
}

function fileUrl(key: string): string {
  return `/api/fichas/file?key=${encodeURIComponent(key)}`;
}

function keyFromFileUrl(value: string): string | null {
  if (!value.startsWith("/api/fichas/file?")) return null;
  try {
    const key = new URL(value, "https://local.invalid").searchParams.get("key") ?? "";
    return key.startsWith("fichas/") && !key.includes("..") ? key : null;
  } catch {
    return null;
  }
}

function decodeDataImage(value: string): {
  bytes: Uint8Array;
  contentType: string;
  extension: string;
} | null {
  const match = value.match(DATA_IMAGE);
  if (!match) return null;
  if (match[2].length > Math.ceil((MAXIMUM_IMAGE_BYTES * 4) / 3) + 8) {
    return null;
  }
  const binary = atob(match[2]);
  if (!binary.length || binary.length > MAXIMUM_IMAGE_BYTES) return null;
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const kind = match[1].toLowerCase();
  const contentType = kind === "png" ? "image/png" : kind === "webp" ? "image/webp" : "image/jpeg";
  const extension = kind === "jpeg" ? "jpg" : kind;
  return { bytes, contentType, extension };
}

async function persistImage(
  bucket: R2Bucket,
  fichaId: string,
  value: unknown,
): Promise<string | null> {
  const source = String(value ?? "");
  const existingKey = keyFromFileUrl(source);
  if (existingKey) {
    return (await bucket.head(existingKey)) ? fileUrl(existingKey) : null;
  }
  const decoded = decodeDataImage(source);
  if (!decoded) return null;
  const digest = await crypto.subtle.digest("SHA-256", decoded.bytes);
  const hash = [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const key = `fichas/${fichaId}/assets/${hash}.${decoded.extension}`;
  if (!(await bucket.head(key))) {
    await bucket.put(key, decoded.bytes, {
      httpMetadata: { contentType: decoded.contentType },
      customMetadata: { fichaId, kind: "ficha-image" },
    });
  }
  return fileUrl(key);
}

async function sanitizeFichaState(
  bucket: R2Bucket,
  id: string,
  value: unknown,
  createdAt: string,
  updatedAt: string,
): Promise<Record<string, unknown>> {
  const source = value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
  const type = source.type === "sublimation" ? "sublimation" : "silk";
  const textKeys = [
    "process",
    "jobLine",
    "fabric",
    "designer",
    "patternMaker",
    "code",
    "placement",
    "price",
    "combination",
    "background",
    "grade",
    "machine",
    "point",
    "angle",
    "lines",
    "supplier",
    "production",
    "printerId",
  ];
  const clean: Record<string, unknown> = {
    libraryId: id,
    referenceId: fichaReferenceId(id, source),
    createdAt,
    updatedAt,
    displayOrder: Number.isFinite(Number(source.displayOrder))
      ? Math.max(0, Math.trunc(Number(source.displayOrder)))
      : 0,
    type,
    pantonesEnabled: type === "silk" || Boolean(source.pantonesEnabled),
  };
  for (const key of textKeys) clean[key] = cleanSharedText(source[key], 100);
  clean.observations = cleanSharedText(source.observations, 1500);

  const colors = Array.isArray(source.colors) ? source.colors.slice(0, 14) : [];
  clean.colors = colors.map((color) => {
    const sample = color && typeof color === "object"
      ? (color as Record<string, unknown>)
      : {};
    return {
      paletteId: cleanSharedText(sample.paletteId, 80),
      itemIndex: Number.isInteger(sample.itemIndex) ? Number(sample.itemIndex) : -1,
      name: cleanSharedText(sample.name, 70),
      reference: cleanSharedText(sample.reference, 30),
      paletteTitle: cleanSharedText(sample.paletteTitle, 70),
      hex: normalizedHex(sample.hex),
      pantone: cleanSharedText(sample.pantone, 40),
      tela: Number.isFinite(Number(sample.tela))
        ? Math.max(1, Math.min(99, Math.trunc(Number(sample.tela))))
        : undefined,
      complement: cleanSharedText(sample.complement, 90),
      query: cleanSharedText(sample.query, 180),
    };
  });

  const gallery = Array.isArray(source.sublimationGallery)
    ? source.sublimationGallery.slice(0, 6)
    : Array.isArray(source.images)
      ? source.images.slice(0, 6)
      : [];
  const rawImages = source.imageData
    ? [source.imageData, ...gallery.filter(image => image !== source.imageData)].slice(0, 6)
    : gallery;
  const images: string[] = [];
  for (const image of rawImages) {
    const stored = await persistImage(bucket, id, image);
    if (stored && !images.includes(stored)) images.push(stored);
  }
  clean.images = images;
  clean.sublimationGallery = images;
  clean.imageData = images[0] ?? "";
  clean.closeupImageData = type === "silk"
    ? (await persistImage(bucket, id, source.closeupImageData)) ?? ""
    : "";
  return clean;
}

export async function GET(): Promise<Response> {
  try {
    const { db } = getSharedStorage();
    const result = await db
      .prepare(
        `SELECT id, state_json, created_at, updated_at, deleted_at
         FROM ficha_library
         ORDER BY CASE WHEN json_valid(state_json)
           THEN COALESCE(CAST(json_extract(state_json, '$.displayOrder') AS INTEGER), 0)
           ELSE 0 END ASC, created_at ASC, id ASC
         LIMIT 1000`,
      )
      .all<FichaRow>();
    const entries: FichaEntry[] = [];
    const deletedIds: string[] = [];
    for (const row of result.results) {
      if (row.deleted_at) {
        deletedIds.push(row.id);
        continue;
      }
      const state = parsedFichaState(row.state_json);
      if (!state) {
        console.error("Ignoring invalid shared ficha payload", row.id);
        continue;
      }
      entries.push({
        id: row.id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        state: {
          ...state,
          libraryId: row.id,
          referenceId: fichaReferenceId(row.id, state),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        },
      });
    }
    entries.sort((left, right) => {
      const leftOrder = Number(left.state.displayOrder);
      const rightOrder = Number(right.state.displayOrder);
      const order = (Number.isFinite(leftOrder) ? leftOrder : 0)
        - (Number.isFinite(rightOrder) ? rightOrder : 0);
      const created = (Date.parse(left.createdAt) || 0) - (Date.parse(right.createdAt) || 0);
      return order || created || left.id.localeCompare(right.id, "en");
    });
    return sharedJson({ ok: true, entries, deletedIds });
  } catch (error) {
    console.error("Shared ficha library read failed", error);
    return sharedJson({ ok: false, code: "ficha_library_unavailable" }, 503);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return sharedJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!(await mayEdit(request))) {
    return sharedJson({ ok: false, code: "edit_session_required" }, 401);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return sharedJson({ ok: false, code: "invalid_request" }, 400);
  }
  if (!isRecord(body)) {
    return sharedJson({ ok: false, code: "invalid_ficha" }, 400);
  }
  const batch = Object.prototype.hasOwnProperty.call(body, "entries");
  const incoming = batch ? (Array.isArray(body.entries) ? body.entries : []) : [body.entry];
  if (incoming.length < 1 || incoming.length > 1000 || incoming.some((value) =>
    !isRecord(value) || !FICHA_ID.test(cleanSharedText(value.id, 80)) || !isRecord(value.state),
  )) {
    return sharedJson({ ok: false, code: "invalid_ficha" }, 400);
  }
  const rawEntries = incoming.map((value) => {
    const raw = value as Record<string, unknown>;
    return {
      id: cleanSharedText(raw.id, 80),
      createdAt: raw.createdAt,
      state: raw.state as Record<string, unknown>,
    };
  });
  if (new Set(rawEntries.map((entry) => entry.id)).size !== rawEntries.length) {
    return sharedJson({ ok: false, code: "invalid_ficha_group" }, 400);
  }

  try {
    const { db, bucket } = getSharedStorage();
    const existing = await db.prepare(
      `SELECT id, state_json, created_at, updated_at, deleted_at
       FROM ficha_library ORDER BY created_at ASC, id ASC`,
    ).all<FichaRow>();
    const byId = new Map<string, FichaRow>(existing.results.map((row: FichaRow) => [row.id, row]));
    if (batch) {
      for (const entry of rawEntries) {
        const row = byId.get(entry.id);
        if (row?.deleted_at) {
          return sharedJson({
            ok: false,
            code: "ficha_deleted",
            message: "Uma ficha desta referência foi excluída em outra sessão. Atualize a biblioteca e reabra a referência antes de salvar.",
          }, 409);
        }
        const expectedUpdatedAt = cleanSharedText(entry.state.updatedAt, 40);
        if (row && expectedUpdatedAt && expectedUpdatedAt !== row.updated_at) {
          return sharedJson({
            ok: false,
            code: "ficha_updated",
            message: "Uma ficha desta referência foi alterada em outra sessão. Atualize a biblioteca e revise os dados antes de salvar.",
          }, 409);
        }
      }
    }
    const identitiesByCode = new Map<string, string>();
    const activeReferences: { id: string; code: string; referenceId: string }[] = existing.results.flatMap((row: FichaRow) => {
      if (row.deleted_at) return [];
      const state = parsedFichaState(row.state_json);
      if (!state) return [];
      const code = normalizedReferenceCode(state.code);
      const referenceId = fichaReferenceId(row.id, state);
      if (code && !identitiesByCode.has(code)) identitiesByCode.set(code, referenceId);
      return [{ id: row.id, code, referenceId }];
    });
    const normalized = rawEntries.map((entry) => {
      const existingRow = byId.get(entry.id);
      const existingState = existingRow ? parsedFichaState(existingRow.state_json) : null;
      const suppliedReferenceId = cleanSharedText(entry.state.referenceId, 180);
      const referenceId = suppliedReferenceId
        || (existingState ? fichaReferenceId(entry.id, existingState) : "")
        || identitiesByCode.get(normalizedReferenceCode(entry.state.code))
        || fichaReferenceId(entry.id, entry.state);
      const state: Record<string, unknown> = { ...entry.state, referenceId };
      return { ...entry, state };
    });
    if (batch) {
      const referenceId = normalized[0].state.referenceId;
      const code = normalizedReferenceCode(normalized[0].state.code);
      if (!code || normalized.some((entry) => entry.state.referenceId !== referenceId
        || normalizedReferenceCode(entry.state.code) !== code)) {
        return sharedJson({ ok: false, code: "invalid_ficha_group" }, 400);
      }
      const incomingIds = new Set(normalized.map((entry) => entry.id));
      if (activeReferences.some((entry) => !incomingIds.has(entry.id)
        && entry.code === code && entry.referenceId !== referenceId)) {
        return sharedJson({ ok: false, code: "reference_exists" }, 409);
      }
    }

    const now = new Date().toISOString();
    const entries: FichaEntry[] = [];
    for (const entry of normalized) {
      const suppliedCreatedAt = cleanSharedText(entry.createdAt, 40);
      const createdAt = byId.get(entry.id)?.created_at ?? (
        Number.isFinite(Date.parse(suppliedCreatedAt))
          ? new Date(suppliedCreatedAt).toISOString()
          : now
      );
      const state = await sanitizeFichaState(bucket, entry.id, entry.state, createdAt, now);
      entries.push({ id: entry.id, createdAt, updatedAt: now, state });
    }
    const statements = entries.map(({ id, createdAt, state }) => {
      const referenceLabel = cleanSharedText(state.jobLine || state.code || "Sem referência", 100);
      const searchText = cleanSharedText([
        state.code, state.jobLine, state.designer, state.combination,
        state.background, state.process, state.type,
      ].join(" "), 700).toLowerCase();
      return db.prepare(
        `INSERT INTO ficha_library
         (id, state_json, reference_label, search_text, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL)
         ON CONFLICT(id) DO UPDATE SET
           state_json = excluded.state_json,
           reference_label = excluded.reference_label,
           search_text = excluded.search_text,
           updated_at = excluded.updated_at,
           deleted_at = NULL`,
      )
      .bind(id, JSON.stringify(state), referenceLabel, searchText, createdAt, now);
    });
    if (batch) await db.batch(statements);
    else await statements[0].run();
    return sharedJson(batch ? { ok: true, entries } : { ok: true, entry: entries[0] });
  } catch (error) {
    console.error("Shared ficha save failed", error);
    return sharedJson({ ok: false, code: "ficha_library_unavailable" }, 503);
  }
}

export async function DELETE(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return sharedJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!(await mayEdit(request))) {
    return sharedJson({ ok: false, code: "edit_session_required" }, 401);
  }
  const id = cleanSharedText(new URL(request.url).searchParams.get("id"), 80);
  if (!FICHA_ID.test(id)) {
    return sharedJson({ ok: false, code: "invalid_ficha" }, 400);
  }
  try {
    const { db } = getSharedStorage();
    const now = new Date().toISOString();
    await db
      .prepare(
        `INSERT INTO ficha_library
         (id, state_json, reference_label, search_text, created_at, updated_at, deleted_at)
         VALUES (?, '{}', '', '', ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at`,
      )
      .bind(id, now, now, now)
      .run();
    return sharedJson({ ok: true, id, deletedAt: now });
  } catch (error) {
    console.error("Shared ficha delete failed", error);
    return sharedJson({ ok: false, code: "ficha_library_unavailable" }, 503);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return sharedJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!(await mayEdit(request))) {
    return sharedJson({ ok: false, code: "edit_session_required" }, 401);
  }

  let body: { order?: unknown };
  try {
    body = (await request.json()) as { order?: unknown };
  } catch {
    return sharedJson({ ok: false, code: "invalid_request" }, 400);
  }
  const order = Array.isArray(body.order)
    ? body.order.map((value) => cleanSharedText(value, 80))
    : [];
  if (
    order.length < 1 ||
    order.length > 1000 ||
    new Set(order).size !== order.length ||
    order.some((id) => !FICHA_ID.test(id))
  ) {
    return sharedJson({ ok: false, code: "invalid_ficha_order" }, 400);
  }

  try {
    const { db } = getSharedStorage();
    const placeholders = order.map(() => "?").join(", ");
    const rows = await db
      .prepare(
        `SELECT id, state_json FROM ficha_library
         WHERE deleted_at IS NULL AND id IN (${placeholders})`,
      )
      .bind(...order)
      .all<Pick<FichaRow, "id" | "state_json">>();
    if (rows.results.length !== order.length) {
      return sharedJson({ ok: false, code: "ficha_order_mismatch" }, 409);
    }

    const byId = new Map<string, string>(
      rows.results.map((row: Pick<FichaRow, "id" | "state_json">) => [row.id, row.state_json]),
    );
    const updatedAt = new Date().toISOString();
    await db.batch(
      order.map((id, index) => {
        const state = JSON.parse(byId.get(id) || "{}") as Record<string, unknown>;
        state.displayOrder = index;
        state.updatedAt = updatedAt;
        return db
          .prepare(
            `UPDATE ficha_library SET state_json = ?, updated_at = ?
             WHERE id = ? AND deleted_at IS NULL`,
          )
          .bind(JSON.stringify(state), updatedAt, id);
      }),
    );
    return sharedJson({ ok: true, order, updatedAt });
  } catch (error) {
    console.error("Shared ficha reorder failed", error);
    return sharedJson({ ok: false, code: "ficha_library_unavailable" }, 503);
  }
}
