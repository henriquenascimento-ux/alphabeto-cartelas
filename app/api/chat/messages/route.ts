import { isSameOriginMutation } from "@/app/server/edit-session";
import {
  allowChatRequest,
  chatFileUrl,
  chatJson,
  cleanChatMessage,
  getChatBindings,
  isValidChatProfileId,
  isValidChatToken,
  isValidClientNonce,
  verifyChatProfile,
} from "@/app/server/chat";

export const dynamic = "force-dynamic";

type MessageRow = {
  id: number;
  author_id: string;
  body: string;
  created_at: string;
  author_name: string;
  author_sector: string;
  avatar_key: string | null;
};

type AttachmentRow = {
  id: number;
  message_id: number;
  storage_key: string;
  file_name: string;
  mime_type: string;
  size: number;
};

async function messagePayloads(
  db: D1Database,
  rows: MessageRow[],
): Promise<Record<string, unknown>[]> {
  if (!rows.length) return [];
  const placeholders = rows.map(() => "?").join(", ");
  const attachments = await db
    .prepare(
      `SELECT id, message_id, storage_key, file_name, mime_type, size
       FROM chat_attachments
       WHERE message_id IN (${placeholders})
       ORDER BY id ASC`,
    )
    .bind(...rows.map((row) => row.id))
    .all<AttachmentRow>();
  const byMessage = new Map<number, AttachmentRow[]>();
  for (const attachment of attachments.results) {
    const group = byMessage.get(attachment.message_id) ?? [];
    group.push(attachment);
    byMessage.set(attachment.message_id, group);
  }
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    author: {
      id: row.author_id,
      name: row.author_name,
      sector: row.author_sector,
      avatarUrl: chatFileUrl(row.avatar_key),
    },
    attachments: (byMessage.get(row.id) ?? []).map((attachment) => ({
      id: attachment.id,
      fileName: attachment.file_name,
      mimeType: attachment.mime_type,
      size: attachment.size,
      url: chatFileUrl(attachment.storage_key),
    })),
  }));
}

async function readMessages(
  db: D1Database,
  after: number,
): Promise<Record<string, unknown>[]> {
  const select = `
    SELECT m.id, m.author_id, m.body, m.created_at,
           p.name AS author_name, p.sector AS author_sector,
           p.avatar_key
    FROM chat_messages AS m
    INNER JOIN chat_profiles AS p ON p.id = m.author_id`;
  const result = after > 0
    ? await db
        .prepare(`${select} WHERE m.id > ? ORDER BY m.id ASC LIMIT 100`)
        .bind(after)
        .all<MessageRow>()
    : await db
        .prepare(
          `SELECT * FROM (${select} ORDER BY m.id DESC LIMIT 80)
           ORDER BY id ASC`,
        )
        .all<MessageRow>();
  return messagePayloads(db, result.results);
}

export async function GET(request: Request): Promise<Response> {
  const profileId = request.headers.get("x-chat-profile-id");
  const profileToken = request.headers.get("x-chat-profile-token");
  if (!isValidChatProfileId(profileId) || !isValidChatToken(profileToken)) {
    return chatJson({ ok: false, code: "profile_required" }, 401);
  }
  const requestedAfter = Number(new URL(request.url).searchParams.get("after"));
  const after = Number.isInteger(requestedAfter)
    ? Math.max(0, Math.min(requestedAfter, 2_147_483_647))
    : 0;
  try {
    const { db } = getChatBindings();
    const profile = await verifyChatProfile(db, profileId, profileToken);
    if (!profile) {
      return chatJson({ ok: false, code: "profile_forbidden" }, 403);
    }
    const messages = await readMessages(db, after);
    return chatJson({ ok: true, messages });
  } catch (error) {
    console.error("Chat messages read failed", error);
    return chatJson({ ok: false, code: "chat_unavailable" }, 503);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return chatJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!allowChatRequest(request, "chat-message", 40, 60_000)) {
    return chatJson({ ok: false, code: "too_many_requests" }, 429);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return chatJson({ ok: false, code: "invalid_request" }, 400);
  }
  const profileId = payload.profileId;
  const profileToken = payload.profileToken;
  const clientNonce = payload.clientNonce;
  const body = cleanChatMessage(payload.body);
  const rawKeys = Array.isArray(payload.attachmentKeys)
    ? payload.attachmentKeys
    : [];
  const attachmentKeys = [
    ...new Set(
      rawKeys
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.slice(0, 700)),
    ),
  ].slice(0, 5);

  if (
    !isValidChatProfileId(profileId) ||
    !isValidChatToken(profileToken) ||
    !isValidClientNonce(clientNonce) ||
    (!body && !attachmentKeys.length) ||
    attachmentKeys.some(
      (key) => !key.startsWith(`chat/files/${profileId}/`) || key.includes(".."),
    )
  ) {
    return chatJson({ ok: false, code: "invalid_message" }, 400);
  }

  try {
    const { db, bucket } = getChatBindings();
    const profile = await verifyChatProfile(db, profileId, profileToken);
    if (!profile) {
      return chatJson({ ok: false, code: "profile_forbidden" }, 403);
    }

    const duplicate = await db
      .prepare("SELECT id FROM chat_messages WHERE client_nonce = ? LIMIT 1")
      .bind(clientNonce)
      .first<{ id: number }>();
    if (duplicate) {
      const messages = await readMessages(db, Math.max(0, duplicate.id - 1));
      return chatJson({ ok: true, message: messages[0] ?? null });
    }

    const storedFiles = await Promise.all(
      attachmentKeys.map(async (key) => ({ key, object: await bucket.head(key) })),
    );
    if (
      storedFiles.some(
        ({ object }) =>
          !object ||
          object.customMetadata?.profileId !== profileId ||
          object.customMetadata?.kind !== "attachment",
      )
    ) {
      return chatJson({ ok: false, code: "invalid_attachment" }, 400);
    }

    const createdAt = new Date().toISOString();
    const inserted = await db
      .prepare(
        `INSERT INTO chat_messages (author_id, body, client_nonce, created_at)
         VALUES (?, ?, ?, ?)
         RETURNING id`,
      )
      .bind(profileId, body, clientNonce, createdAt)
      .first<{ id: number }>();
    if (!inserted) throw new Error("Message insert returned no id");

    if (storedFiles.length) {
      await db.batch(
        storedFiles.map(({ key, object }) =>
          db
            .prepare(
              `INSERT INTO chat_attachments
               (message_id, storage_key, file_name, mime_type, size)
               VALUES (?, ?, ?, ?, ?)`,
            )
            .bind(
              inserted.id,
              key,
              object?.customMetadata?.fileName || "arquivo",
              object?.customMetadata?.mimeType || "application/octet-stream",
              object?.size || 0,
            ),
        ),
      );
    }

    const messages = await readMessages(db, Math.max(0, inserted.id - 1));
    return chatJson({ ok: true, message: messages[0] ?? null }, 201);
  } catch (error) {
    console.error("Chat message save failed", error);
    return chatJson({ ok: false, code: "chat_unavailable" }, 503);
  }
}
