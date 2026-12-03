import { getSharedStorage } from "@/app/server/shared-storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!key.startsWith("fichas/") || key.includes("..") || key.length > 700) {
    return new Response("Imagem inválida", { status: 400 });
  }
  try {
    const { bucket } = getSharedStorage();
    const object = await bucket.get(key);
    if (!object) return new Response("Imagem não encontrada", { status: 404 });
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("Content-Disposition", "inline");
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    headers.set("ETag", object.httpEtag);
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(object.body, { headers });
  } catch (error) {
    console.error("Shared ficha image read failed", error);
    return new Response("Imagem indisponível", { status: 503 });
  }
}
