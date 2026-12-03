import { getSharedStorage } from "@/app/server/shared-storage";

export async function readCatalogState() {
  const { db } = getSharedStorage();
  const row = await db.prepare(
    "SELECT payload_json, updated_at FROM shared_site_state WHERE key = ? LIMIT 1",
  ).bind("catalog").first<{ payload_json: string; updated_at: string }>();
  return row ? { state: JSON.parse(row.payload_json), updatedAt: row.updated_at } : { state: null, updatedAt: null };
}
