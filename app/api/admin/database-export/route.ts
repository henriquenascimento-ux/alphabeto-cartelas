import { hasValidEditSession } from "@/app/server/edit-session";
import { getAlphaCartelasRuntimeEnv } from "@/app/server/runtime-env";
import { getSharedStorage, sharedJson } from "@/app/server/shared-storage";

export const dynamic = "force-dynamic";

type SchemaEntry = { name: string; tbl_name: string; type: "table" | "index" | "trigger" | "view"; sql: string | null };
type DatabaseValue = string | number | boolean | null | ArrayBuffer | Uint8Array | number[];

const APPLICATION_TABLES = new Set([
  "access_devices", "aviamento_categorias", "aviamentos", "chat_attachments",
  "chat_messages", "chat_profiles", "chat_read_states", "ficha_library",
  "shared_site_state", "site_downloads",
]);

function identifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

function literal(value: DatabaseValue): string {
  if (value === null) return "NULL";
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (value instanceof ArrayBuffer || value instanceof Uint8Array || Array.isArray(value)) {
    const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : value;
    return `X'${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}'`;
  }
  throw new Error("Unsupported D1 value in backup");
}

export async function GET(request: Request): Promise<Response> {
  const { EDIT_SESSION_SECRET } = getAlphaCartelasRuntimeEnv();
  if (!EDIT_SESSION_SECRET || !(await hasValidEditSession(request, EDIT_SESSION_SECRET))) {
    return sharedJson({ ok: false, message: "Libere a edição para exportar o banco de dados." }, 401);
  }

  let stage = "schema";
  try {
    const { db } = getSharedStorage();
    const schema = await db.prepare(
      `SELECT name, tbl_name, type, sql FROM sqlite_master
       WHERE type IN ('table', 'index', 'trigger', 'view')
       ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'view' THEN 1 ELSE 2 END, name`,
    ).all<SchemaEntry>();
    const tables: SchemaEntry[] = schema.results.filter((entry: SchemaEntry) => entry.type === "table" && entry.sql && APPLICATION_TABLES.has(entry.name));
    if (tables.length !== APPLICATION_TABLES.size) throw new Error("Expected application tables missing");
    const lines = [
      "-- ALPHABETO: cópia do banco Cloudflare D1",
      `-- Exportado em ${new Date().toISOString()}`,
      "-- Importe em um banco SQLite/D1 vazio. Imagens e outros arquivos do R2 são separados.",
      "PRAGMA foreign_keys=OFF;",
      "BEGIN TRANSACTION;",
    ];

    for (const table of tables) {
      stage = table.name;
      lines.push(`${table.sql};`);
      const tableName = identifier(table.name);
      let offset = 0;
      for (;;) {
        const page = await db.prepare(`SELECT * FROM ${tableName} ORDER BY rowid LIMIT 500 OFFSET ?`)
          .bind(offset).all<Record<string, DatabaseValue>>();
        for (const row of page.results) {
          const columns = Object.keys(row);
          lines.push(`INSERT INTO ${tableName} (${columns.map(identifier).join(", ")}) VALUES (${columns.map((name) => literal(row[name])).join(", ")});`);
        }
        if (page.results.length < 500) break;
        offset += page.results.length;
      }
    }
    stage = "indexes";
    for (const entry of schema.results) {
      if (entry.type !== "table" && entry.sql && APPLICATION_TABLES.has(entry.tbl_name)) lines.push(`${entry.sql};`);
    }
    stage = "file";
    lines.push("COMMIT;", "PRAGMA foreign_keys=ON;", "");

    const date = new Date().toISOString().slice(0, 10);
    return new Response(lines.join("\n"), {
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="ALPHABETO_banco_D1_${date}.sql"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("D1 backup export failed at", stage, error);
    return sharedJson({ ok: false, message: `Não foi possível exportar o banco na etapa ${stage}.` }, 503);
  }
}
