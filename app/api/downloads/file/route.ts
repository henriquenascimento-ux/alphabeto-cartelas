import { getSharedStorage } from "@/app/server/shared-storage";

export const dynamic = "force-dynamic";
const FILE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request): Promise<Response> {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!FILE_ID.test(id)) return new Response("Arquivo inválido", { status: 400 });
  try {
    const { db, bucket } = getSharedStorage();
    const row = await db.prepare("SELECT storage_key, filename FROM site_downloads WHERE id = ?")
      .bind(id).first<{ storage_key: string; filename: string }>();
    if (!row) return new Response("Arquivo não encontrado", { status: 404 });
    const object = await bucket.get(row.storage_key);
    if (!object) return new Response("Arquivo não encontrado", { status: 404 });
    const fallback = row.filename.replace(/[^a-zA-Z0-9._ -]/g, "_");
    const encoded = encodeURIComponent(row.filename).replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
    return new Response(object.body, { headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(object.size),
      "Content-Disposition": `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
      "Cache-Control": "no-store",
      "ETag": object.httpEtag,
    } });
  } catch (error) {
    console.error("Download file read failed", error);
    return new Response("Arquivo indisponível. Tente novamente.", { status: 503 });
  }
}
