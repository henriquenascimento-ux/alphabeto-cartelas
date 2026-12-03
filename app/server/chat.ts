import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";

export type StoredChatProfile = {
  id: string;
  token_hash: string;
  name: string;
  sector: string;
  avatar_key: string | null;
};

const encoder = new TextEncoder();
const rateLimits = new Map<string, { count: number; resetAt: number }>();

export function getChatBindings(): { db: D1Database; bucket: R2Bucket } {
  const bindings = getAlphaCartelasRuntimeEnv();
  if (!bindings.DB || !bindings.BUCKET) {
    throw new Error("Chat storage bindings are unavailable");
  }
  return { db: bindings.DB, bucket: bindings.BUCKET };
}

export function cleanChatField(value: unknown, maxLength: number): string {
  return typeof value === "string"
    ? value
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength)
    : "";
}

export function cleanChatMessage(value: unknown): string {
  return typeof value === "string"
    ? value
        .replace(/\r\n?/g, "\n")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .trim()
        .slice(0, 4_000)
    : "";
}

export function isValidChatProfileId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export function isValidChatToken(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 24 &&
    value.length <= 200 &&
    /^[A-Za-z0-9_-]+$/.test(value)
  );
}

export function isValidClientNonce(value: unknown): value is string {
  return isValidChatProfileId(value);
}

export async function hashChatToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(left: string, right: string): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |=
      (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

export async function verifyChatProfile(
  db: D1Database,
  profileId: string,
  profileToken: string,
): Promise<StoredChatProfile | null> {
  const profile = await db
    .prepare(
      `SELECT id, token_hash, name, sector, avatar_key
       FROM chat_profiles
       WHERE id = ?
       LIMIT 1`,
    )
    .bind(profileId)
    .first<StoredChatProfile>();
  if (!profile) return null;
  const suppliedHash = await hashChatToken(profileToken);
  return constantTimeEqual(profile.token_hash, suppliedHash) ? profile : null;
}

export function chatFileUrl(key: string | null): string | null {
  return key ? `/api/chat/file?key=${encodeURIComponent(key)}` : null;
}

export function chatJson(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function clientKey(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export function allowChatRequest(
  request: Request,
  scope: string,
  maximum: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  if (rateLimits.size > 2_000) {
    for (const [key, state] of rateLimits) {
      if (state.resetAt <= now) rateLimits.delete(key);
    }
  }
  const key = `${scope}:${clientKey(request)}`;
  const current = rateLimits.get(key);
  if (!current || current.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= maximum) return false;
  current.count += 1;
  return true;
}
