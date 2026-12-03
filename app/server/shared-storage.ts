import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";

export function getSharedStorage(): { db: D1Database; bucket: R2Bucket } {
  const bindings = getAlphaCartelasRuntimeEnv();
  if (!bindings.DB || !bindings.BUCKET) {
    throw new Error("Shared storage bindings are unavailable");
  }
  return { db: bindings.DB, bucket: bindings.BUCKET };
}

export function sharedJson(
  body: Record<string, unknown>,
  status = 200,
  headers: HeadersInit = {},
): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

export function cleanSharedText(value: unknown, maximum: number): string {
  return typeof value === "string"
    ? value
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maximum)
    : "";
}
