import { isSameOriginMutation } from "@/app/server/edit-session";
import {
  allowChatRequest,
  chatFileUrl,
  chatJson,
  cleanChatField,
  getChatBindings,
  hashChatToken,
  isValidChatProfileId,
  isValidChatToken,
  verifyChatProfile,
} from "@/app/server/chat";

export const dynamic = "force-dynamic";

function publicProfile(profile: {
  id: string;
  name: string;
  sector: string;
  avatar_key: string | null;
}) {
  return {
    id: profile.id,
    name: profile.name,
    sector: profile.sector,
    avatarUrl: chatFileUrl(profile.avatar_key),
  };
}

export async function GET(request: Request): Promise<Response> {
  const profileId = request.headers.get("x-chat-profile-id");
  const profileToken = request.headers.get("x-chat-profile-token");
  if (!isValidChatProfileId(profileId) || !isValidChatToken(profileToken)) {
    return chatJson({ ok: false, code: "invalid_profile" }, 400);
  }
  try {
    const { db } = getChatBindings();
    const profile = await verifyChatProfile(db, profileId, profileToken);
    if (!profile) {
      return chatJson({ ok: false, code: "profile_not_found" }, 404);
    }
    return chatJson({ ok: true, profile: publicProfile(profile) });
  } catch (error) {
    console.error("Chat profile lookup failed", error);
    return chatJson({ ok: false, code: "chat_unavailable" }, 503);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return chatJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!allowChatRequest(request, "chat-profile", 20, 60_000)) {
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
  const name = cleanChatField(payload.name, 80);
  const sector = cleanChatField(payload.sector, 80);
  const avatarSupplied = Object.prototype.hasOwnProperty.call(payload, "avatarKey");
  const avatarKey = avatarSupplied
    ? cleanChatField(payload.avatarKey, 500) || null
    : undefined;

  if (
    !isValidChatProfileId(profileId) ||
    !isValidChatToken(profileToken) ||
    name.length < 2 ||
    sector.length < 2 ||
    (avatarKey && !avatarKey.startsWith(`chat/avatars/${profileId}/`))
  ) {
    return chatJson({ ok: false, code: "invalid_profile" }, 400);
  }

  try {
    const { db } = getChatBindings();
    const existing = await db
      .prepare(
        `SELECT id, token_hash, name, sector, avatar_key
         FROM chat_profiles
         WHERE id = ?
         LIMIT 1`,
      )
      .bind(profileId)
      .first<{
        id: string;
        token_hash: string;
        name: string;
        sector: string;
        avatar_key: string | null;
      }>();
    const tokenHash = await hashChatToken(profileToken);
    const timestamp = new Date().toISOString();

    if (existing) {
      const verified = await verifyChatProfile(db, profileId, profileToken);
      if (!verified) {
        return chatJson({ ok: false, code: "profile_forbidden" }, 403);
      }
      const nextAvatarKey =
        avatarKey === undefined ? existing.avatar_key : avatarKey;
      await db
        .prepare(
          `UPDATE chat_profiles
           SET name = ?, sector = ?, avatar_key = ?, updated_at = ?
           WHERE id = ?`,
        )
        .bind(name, sector, nextAvatarKey, timestamp, profileId)
        .run();
      return chatJson({
        ok: true,
        profile: publicProfile({
          id: profileId,
          name,
          sector,
          avatar_key: nextAvatarKey,
        }),
      });
    }

    await db
      .prepare(
        `INSERT INTO chat_profiles
         (id, token_hash, name, sector, avatar_key, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        profileId,
        tokenHash,
        name,
        sector,
        avatarKey ?? null,
        timestamp,
        timestamp,
      )
      .run();
    return chatJson(
      {
        ok: true,
        profile: publicProfile({
          id: profileId,
          name,
          sector,
          avatar_key: avatarKey ?? null,
        }),
      },
      201,
    );
  } catch (error) {
    console.error("Chat profile save failed", error);
    return chatJson({ ok: false, code: "chat_unavailable" }, 503);
  }
}
