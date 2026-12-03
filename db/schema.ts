import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const chatProfiles = sqliteTable("chat_profiles", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").notNull(),
  name: text("name").notNull(),
  sector: text("sector").notNull(),
  avatarKey: text("avatar_key"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  authorId: text("author_id")
    .notNull()
    .references(() => chatProfiles.id, { onDelete: "cascade" }),
  body: text("body").notNull().default(""),
  clientNonce: text("client_nonce").notNull().unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const chatAttachments = sqliteTable(
  "chat_attachments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    messageId: integer("message_id")
      .notNull()
      .references(() => chatMessages.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
  },
  (table) => [
    index("idx_chat_attachments_message_id").on(table.messageId),
  ],
);

export const sharedSiteState = sqliteTable("shared_site_state", {
  key: text("key").primaryKey(),
  payloadJson: text("payload_json").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const siteDownloads = sqliteTable("site_downloads", {
  id: text("id").primaryKey(),
  storageKey: text("storage_key").notNull(),
  filename: text("filename").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  version: text("version").notNull().default(""),
  previewKey: text("preview_key"),
  previewIndex: text("preview_index"),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const fichaLibrary = sqliteTable(
  "ficha_library",
  {
    id: text("id").primaryKey(),
    stateJson: text("state_json").notNull(),
    referenceLabel: text("reference_label").notNull().default(""),
    searchText: text("search_text").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    deletedAt: text("deleted_at"),
  },
  (table) => [index("idx_ficha_library_updated_at").on(table.updatedAt)],
);

// Original photographs live in BUCKET; the bounded metadata array makes each ficha write atomic.
export const aviamentos = sqliteTable("aviamentos", {
 id:text("id").primaryKey(), categoria:text("categoria").notNull(),subtipo:text("subtipo").notNull().default(""),nome:text("nome").notNull(),
 referencia:text("referencia").notNull().default(""),codigoInterno:text("codigo_interno").notNull().default(""),cor:text("cor").notNull().default(""),
 dimensao:text("dimensao").notNull().default(""),material:text("material").notNull().default(""),acabamento:text("acabamento").notNull().default(""),
 fornecedor:text("fornecedor").notNull().default(""),descricao:text("descricao").notNull().default(""),fotosJson:text("fotos_json").notNull().default("[]"),
 fotoCapaId:text("foto_capa_id"),searchText:text("search_text").notNull().default(""),version:integer("version").notNull().default(1),
 createdAt:text("created_at").notNull(),updatedAt:text("updated_at").notNull(),createdBy:text("created_by").notNull().default(""),updatedBy:text("updated_by").notNull().default(""),
},t=>[uniqueIndex("aviamentos_codigo_unico").on(t.codigoInterno).where(sql`${t.codigoInterno} <> ''`),index("aviamentos_categoria_data").on(t.categoria,t.createdAt),index("aviamentos_nome").on(t.nome),index("aviamentos_created_at").on(t.createdAt)]);
export const aviamentoCategorias=sqliteTable("aviamento_categorias",{id:text("id").primaryKey(),nome:text("nome").notNull(),normalizedName:text("normalized_name").notNull().unique(),createdAt:text("created_at").notNull()});

export const accessDevices = sqliteTable('access_devices', {
  id: text('id').primaryKey(), tokenHash: text('token_hash').notNull(),
  displayName: text('display_name').notNull().default(''), nameSearch: text('name_search').notNull().default(''),
  deviceSearch: text('device_search').notNull().default(''), kind: text('kind').notNull(),
  browser: text('browser').notNull(), os: text('os').notNull(), model: text('model').notNull().default(''),
  mode: text('mode').notNull().default('browser'), firstSeen: integer('first_seen').notNull(), lastSeen: integer('last_seen').notNull(),
}, table => [index('access_devices_last_seen').on(table.lastSeen)]);
