import { getSharedStorage, sharedJson, cleanSharedText } from "../../../server/shared-storage";
import { aviamentoPhotoUrl, listAviamentos, normalizeSearch } from "../../../server/aviamentos-core.mjs";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "https://alphachat.alphabeto-4242.chatgpt.site",
  "X-Content-Type-Options": "nosniff",
};
const fichaCategories = ["Silk", "Sublimação", "Industrial"];
const pageSize = 24;
const maxReferences = 40;
const ids = {
  ficha: /^[a-z\d-]{8,80}$/i,
  industrial: /^industrial-[a-z\d-]{4,64}$/i,
  aviamento: /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i,
};
type ItemType = keyof typeof ids;
type Item = {
  type: ItemType;
  id: string;
  title: string;
  category: string;
  reference: string;
  description: string;
  image: string | null;
};
type FichaRow = {
  id: string;
  code: string;
  category: string;
  fabric: string;
  placement: string;
  line: string;
  process: string;
  image: string | null;
  updated: string;
};
type IndustrialRow = { id: string; reference: string; title: string; image: string | null; updated: string };
type AviamentoRow = {
  id: string;
  nome: string;
  categoria: string;
  referencia: string;
  codigo_interno: string;
  cor: string;
  foto_capa_id: string | null;
};
const values = (count: number) => Array(count).fill("?").join(", ");
const summary = (...parts: unknown[]) => [...new Set(parts.map((part) => cleanSharedText(part, 100)).filter(Boolean))].join(" · ");

function fichaImage(path: unknown) {
  if (typeof path !== "string" || !path.startsWith("/api/fichas/file?") || path.length > 800) return null;
  const key = new URL(path, "https://local.invalid").searchParams.get("key");
  return key?.startsWith("fichas/") && !key.includes("..")
    ? "/api/fichas/file?key=" + encodeURIComponent(key) : null;
}

async function fichas(db: D1Database, selected?: string[]) {
  if (selected?.length === 0) return [];
  const { results } = await db.prepare(`
    SELECT id, COALESCE(nullif(json_extract(state_json, '$.code'), ''), reference_label) AS code,
      CASE WHEN json_extract(state_json, '$.type') = 'sublimation' THEN 'Sublimação' ELSE 'Silk' END AS category,
      json_extract(state_json, '$.fabric') AS fabric,
      json_extract(state_json, '$.placement') AS placement,
      json_extract(state_json, '$.jobLine') AS line,
      json_extract(state_json, '$.process') AS process,
      coalesce(
        CASE WHEN json_extract(state_json, '$.imageData') LIKE '/api/fichas/file?%' THEN substr(json_extract(state_json, '$.imageData'), 1, 801) END,
        CASE WHEN json_extract(state_json, '$.sublimationGallery[0]') LIKE '/api/fichas/file?%' THEN substr(json_extract(state_json, '$.sublimationGallery[0]'), 1, 801) END,
        CASE WHEN json_extract(state_json, '$.images[0]') LIKE '/api/fichas/file?%' THEN substr(json_extract(state_json, '$.images[0]'), 1, 801) END,
        CASE WHEN json_extract(state_json, '$.closeupImageData') LIKE '/api/fichas/file?%' THEN substr(json_extract(state_json, '$.closeupImageData'), 1, 801) END
      ) AS image,
      updated_at AS updated
    FROM ficha_library WHERE deleted_at IS NULL AND json_valid(state_json)
    ${selected ? `AND id IN (${values(selected.length)})` : ""}
    ORDER BY updated_at DESC, id LIMIT 1000
  `).bind(...(selected ?? [])).all<FichaRow>();
  return results.filter(({ id }) => ids.ficha.test(id)).map((row) => {
    const reference = cleanSharedText(row.code, 100);
    return {
      type: "ficha", id: row.id, title: reference || "Ficha sem referência", category: row.category,
      reference, description: summary(row.placement, row.fabric, row.line, row.process),
      image: fichaImage(row.image), updated: row.updated,
    } satisfies Item & { updated: string };
  });
}

const industrialPrefix = "industrial-ficha:";

async function industrialFichas(db: D1Database, selected?: string[]) {
  if (selected?.length === 0) return [];
  const { results } = await db.prepare(`
    SELECT substr(key, ${industrialPrefix.length + 1}) AS id, json_extract(payload_json, '$.reference') AS reference,
      json_extract(payload_json, '$.title') AS title,
      substr(json_extract(payload_json, '$.previewUrl'), 1, 801) AS image,
      updated_at AS updated
    FROM shared_site_state
    WHERE ${selected ? `key IN (${values(selected.length)})` : "key LIKE 'industrial-ficha:%'"} AND json_valid(payload_json)
    ORDER BY updated_at DESC, key LIMIT 500
  `).bind(...(selected ?? []).map((id) => industrialPrefix + id)).all<IndustrialRow>();
  return results.filter(({ id }) => ids.industrial.test(id)).map((row) => {
    const reference = cleanSharedText(row.reference, 100);
    return {
      type: "industrial", id: row.id, title: cleanSharedText(row.title, 180) || reference || "Ficha industrial",
      category: "Industrial", reference, description: "", image: fichaImage(row.image), updated: row.updated,
    } satisfies Item & { updated: string };
  });
}

function aviamento(row: AviamentoRow): Item {
  return {
    type: "aviamento", id: row.id, title: row.nome, category: row.categoria,
    reference: summary(row.codigo_interno, row.referencia), description: row.cor,
    image: row.foto_capa_id ? aviamentoPhotoUrl(row.id, row.foto_capa_id) : null,
  };
}

async function aviamentosById(db: D1Database, selected: string[]) {
  if (!selected.length) return [];
  const { results } = await db.prepare(`
    SELECT id, categoria, nome, referencia, codigo_interno, cor, foto_capa_id
    FROM aviamentos WHERE id IN (${values(selected.length)})
  `).bind(...selected).all<AviamentoRow>();
  return results.map(aviamento);
}

function withoutDate({ updated: _updated, ...item }: Item & { updated: string }): Item {
  return item;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const refs = params.getAll("item");
  const reply = (body: Record<string, unknown>, status = 200) => sharedJson(body, status, headers);
  try {
    if (refs.length) {
      if (refs.length > maxReferences) return reply({ code: "invalid_references" }, 400);
      const selected: Record<ItemType, string[]> = { ficha: [], industrial: [], aviamento: [] };
      for (const ref of new Set(refs)) {
        const [type, id, extra] = ref.split(":");
        if (extra !== undefined || !Object.hasOwn(ids, type) || !ids[type as ItemType].test(id ?? "")) {
          return reply({ code: "invalid_reference" }, 400);
        }
        selected[type as ItemType].push(id);
      }
      const { db } = getSharedStorage();
      const [standard, industrial, trims] = await Promise.all([
        fichas(db, selected.ficha), industrialFichas(db, selected.industrial), aviamentosById(db, selected.aviamento),
      ]);
      return reply({ items: [...standard.map(withoutDate), ...industrial.map(withoutDate), ...trims] });
    }

    const collection = params.get("colecao");
    const page = Math.min(100000, Math.max(1, parseInt(params.get("page") ?? "", 10) || 1));
    const query = cleanSharedText(params.get("q"), 100);
    const category = cleanSharedText(params.get("categoria"), 80);
    if (collection === "aviamentos") {
      const result = await listAviamentos(getSharedStorage(), new URLSearchParams({
        q: query, categoria: category, page: String(page),
      }));
      return reply({
        items: result.items.map(aviamento), categories: result.categories.map(({ nome }: { nome: string }) => nome),
        total: result.total, pageSize: result.pageSize,
      });
    }
    if (collection !== "fichas") return reply({ code: "invalid_collection" }, 400);
    const { db } = getSharedStorage();
    const [standard, industrial] = await Promise.all([fichas(db), industrialFichas(db)]);
    const terms = normalizeSearch(query).split(" ").filter(Boolean);
    const matches = [...standard, ...industrial].filter((item) => {
      if (category && item.category !== category) return false;
      const searchable = normalizeSearch([item.title, item.reference, item.category, item.description].join(" "));
      return terms.every((term) => searchable.includes(term));
    }).sort((a, b) => b.updated.localeCompare(a.updated) || a.id.localeCompare(b.id));
    const start = (page - 1) * pageSize;
    return reply({
      items: matches.slice(start, start + pageSize).map(withoutDate),
      categories: fichaCategories, total: matches.length, pageSize,
    });
  } catch (error) {
    console.error("Falha ao ler a biblioteca para o ALPHACHAT", error);
    return reply({ code: "catalog_unavailable" }, 503);
  }
}
