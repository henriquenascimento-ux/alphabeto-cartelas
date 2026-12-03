CREATE TABLE `ficha_library` (
	`id` text PRIMARY KEY NOT NULL,
	`state_json` text NOT NULL,
	`reference_label` text DEFAULT '' NOT NULL,
	`search_text` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
CREATE INDEX `idx_ficha_library_updated_at` ON `ficha_library` (`updated_at`);--> statement-breakpoint
CREATE TABLE `shared_site_state` (
	`key` text PRIMARY KEY NOT NULL,
	`payload_json` text NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
PRAGMA optimize;
