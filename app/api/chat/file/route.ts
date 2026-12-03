import { getChatBindings } from "@/app/server/chat";

export const dynamic = "force-dynamic";

function contentDisposition(kind: string, fileName: string): string {
  const disposition = kind === "avatar" ? "inline" : "attachment";
  const safeAscii = fileName.replace(/[^A-Za-z0-9._ -]/g, "_");
  return `${disposition}; filename="${safeAscii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function GET(request: Request): Promise<Response> {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!key.startsWith("chat/") || key.includes("..") || key.length > 700) {
    return new Response("Arquivo inválido", { status: 400 });
  }
  try {
    const { bucket } = getChatBindings();
    const object = await bucket.get(key);
    if (!object) return new Response("Arquivo não encontrado", { status: 404 });
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    const fileName = object.customMetadata?.fileName || "arquivo";
    const kind = object.customMetadata?.kind || "attachment";
    headers.set("Content-Disposition", contentDisposition(kind, fileName));
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    headers.set("ETag", object.httpEtag);
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(object.body, { headers });
  } catch (error) {
    console.error("Chat file read failed", error);
    return new Response("Arquivo indisponível", { status: 503 });
  }
}
