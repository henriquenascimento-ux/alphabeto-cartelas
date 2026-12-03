CREATE TABLE `access_devices` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`display_name` text DEFAULT '' NOT NULL,
	`name_search` text DEFAULT '' NOT NULL,
	`device_search` text DEFAULT '' NOT NULL,
	`kind` text NOT NULL,
	`browser` text NOT NULL,
	`os` text NOT NULL,
	`model` text DEFAULT '' NOT NULL,
	`mode` text DEFAULT 'browser' NOT NULL,
	`first_seen` integer NOT NULL,
	`last_seen` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `access_devices_last_seen` ON `access_devices` (`last_seen`);