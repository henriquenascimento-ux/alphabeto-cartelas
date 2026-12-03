CREATE TABLE `aviamento_categorias` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`normalized_name` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `aviamento_categorias_normalized_name_unique` ON `aviamento_categorias` (`normalized_name`);--> statement-breakpoint
CREATE TABLE `aviamentos` (
	`id` text PRIMARY KEY NOT NULL,
	`categoria` text NOT NULL,
	`subtipo` text DEFAULT '' NOT NULL,
	`nome` text NOT NULL,
	`referencia` text DEFAULT '' NOT NULL,
	`codigo_interno` text DEFAULT '' NOT NULL,
	`cor` text DEFAULT '' NOT NULL,
	`dimensao` text DEFAULT '' NOT NULL,
	`material` text DEFAULT '' NOT NULL,
	`acabamento` text DEFAULT '' NOT NULL,
	`fornecedor` text DEFAULT '' NOT NULL,
	`descricao` text DEFAULT '' NOT NULL,
	`fotos_json` text DEFAULT '[]' NOT NULL,
	`foto_capa_id` text,
	`search_text` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`created_by` text DEFAULT '' NOT NULL,
	`updated_by` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `aviamentos_codigo_unico` ON `aviamentos` (`codigo_interno`) WHERE "aviamentos"."codigo_interno" <> '';--> statement-breakpoint
CREATE INDEX `aviamentos_categoria_data` ON `aviamentos` (`categoria`,`created_at`);--> statement-breakpoint
CREATE INDEX `aviamentos_nome` ON `aviamentos` (`nome`);--> statement-breakpoint
CREATE INDEX `aviamentos_created_at` ON `aviamentos` (`created_at`);