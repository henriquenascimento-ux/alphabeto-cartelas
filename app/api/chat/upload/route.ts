import { isSameOriginMutation } from "@/app/server/edit-session";
import {
  allowChatRequest,
  chatFileUrl,
  chatJson,
  cleanChatField,
  getChatBindings,
  isValidChatProfileId,
  isValidChatToken,
  verifyChatProfile,
} from "@/app/server/chat";

export const dynamic = "force-dynamic";

const AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const ATTACHMENT_TYPES = new Set([
  ...AVATAR_TYPES,
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);
const TYPE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
  "text/csv": ".csv",
  "application/msword": ".doc",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.ms-powerpoint": ".ppt",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    ".docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    ".xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    ".pptx",
};

function safeFileName(value: string): string {
  return (
    cleanChatField(value, 180)
      .replace(/[\\/:*?"<>|]/g, "-")
      .replace(/^\.+/, "") || "arquivo"
  );
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) {
    return chatJson({ ok: false, code: "origin_rejected" }, 403);
  }
  if (!allowChatRequest(request, "chat-upload", 30, 5 * 60_000)) {
    return chatJson({ ok: false, code: "too_many_requests" }, 429);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return chatJson({ ok: false, code: "invalid_request" }, 400);
  }
  const profileId = form.get("profileId");
  const profileToken = form.get("profileToken");
  const kind = form.get("kind") === "avatar" ? "avatar" : "attachment";
  const file = form.get("file");
  if (
    !isValidChatProfileId(profileId) ||
    !isValidChatToken(profileToken) ||
    !(file instanceof File)
  ) {
    return chatJson({ ok: false, code: "invalid_upload" }, 400);
  }

  const allowedTypes = kind === "avatar" ? AVATAR_TYPES : ATTACHMENT_TYPES;
  const maximumSize = kind === "avatar" ? 2 * 1024 * 1024 : 10 * 1024 * 1024;
  const mimeType = file.type.toLowerCase();
  if (!allowedTypes.has(mimeType) || file.size <= 0 || file.size > maximumSize) {
    return chatJson(
      {
        ok: false,
        code: file.size > maximumSize ? "file_too_large" : "file_type_rejected",
      },
      400,
    );
  }

  try {
    const { db, bucket } = getChatBindings();
    const profile = await verifyChatProfile(db, profileId, profileToken);
    if (!profile) {
      return chatJson({ ok: false, code: "profile_forbidden" }, 403);
    }
    const fileName = safeFileName(file.name);
    const extension = TYPE_EXTENSIONS[mimeType] ?? "";
    const folder = kind === "avatar" ? "avatars" : "files";
    const key = `chat/${folder}/${profileId}/${crypto.randomUUID()}${extension}`;
    await bucket.put(key, await file.arrayBuffer(), {
      httpMetadata: { contentType: mimeType },
      customMetadata: {
        profileId,
        kind,
        fileName,
        mimeType,
      },
    });
    return chatJson(
      {
        ok: true,
        file: {
          key,
          fileName,
          mimeType,
          size: file.size,
          url: chatFileUrl(key),
        },
      },
      201,
    );
  } catch (error) {
    console.error("Chat upload failed", error);
    return chatJson({ ok: false, code: "chat_unavailable" }, 503);
  }
}
