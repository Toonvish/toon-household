CREATE TABLE `contracts_contracts` (
	`id` text PRIMARY KEY NOT NULL,
	`household_id` text NOT NULL,
	`name` text NOT NULL,
	`provider` text,
	`category` text NOT NULL,
	`amount_cents` integer,
	`interval` text NOT NULL,
	`customer_number` text,
	`term_end` text,
	`notice_value` integer NOT NULL,
	`notice_unit` text NOT NULL,
	`renewal_months` integer NOT NULL,
	`ends_on` text,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "contracts_contracts_amount" CHECK("contracts_contracts"."amount_cents" is null or "contracts_contracts"."amount_cents" >= 0),
	CONSTRAINT "contracts_contracts_interval" CHECK("contracts_contracts"."interval" in ('monthly', 'quarterly', 'halfYearly', 'yearly')),
	CONSTRAINT "contracts_contracts_notice_unit" CHECK("contracts_contracts"."notice_unit" in ('weeks', 'months')),
	CONSTRAINT "contracts_contracts_notice_value" CHECK("contracts_contracts"."notice_value" >= 0),
	CONSTRAINT "contracts_contracts_renewal" CHECK("contracts_contracts"."renewal_months" >= 0),
	CONSTRAINT "contracts_contracts_term_end" CHECK("contracts_contracts"."term_end" is null or "contracts_contracts"."term_end" glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "contracts_contracts_ends_on" CHECK("contracts_contracts"."ends_on" is null or "contracts_contracts"."ends_on" glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);
--> statement-breakpoint
CREATE INDEX `contracts_contracts_household_idx` ON `contracts_contracts` (`household_id`);--> statement-breakpoint
CREATE TABLE `contracts_devices` (
	`id` text PRIMARY KEY NOT NULL,
	`household_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`model` text,
	`location` text,
	`purchased_on` text,
	`price_cents` integer,
	`warranty_months` integer,
	`serial_number` text,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "contracts_devices_price" CHECK("contracts_devices"."price_cents" is null or "contracts_devices"."price_cents" >= 0),
	CONSTRAINT "contracts_devices_warranty" CHECK("contracts_devices"."warranty_months" is null or "contracts_devices"."warranty_months" >= 1),
	CONSTRAINT "contracts_devices_purchased_on" CHECK("contracts_devices"."purchased_on" is null or "contracts_devices"."purchased_on" glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);
--> statement-breakpoint
CREATE INDEX `contracts_devices_household_idx` ON `contracts_devices` (`household_id`);--> statement-breakpoint
CREATE TABLE `contracts_maintenance` (
	`id` text PRIMARY KEY NOT NULL,
	`household_id` text NOT NULL,
	`device_id` text NOT NULL,
	`title` text NOT NULL,
	`interval_months` integer NOT NULL,
	`next_due_on` text NOT NULL,
	`last_done_on` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`device_id`) REFERENCES `contracts_devices`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "contracts_maintenance_interval" CHECK("contracts_maintenance"."interval_months" >= 1),
	CONSTRAINT "contracts_maintenance_next_due_on" CHECK("contracts_maintenance"."next_due_on" glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "contracts_maintenance_last_done_on" CHECK("contracts_maintenance"."last_done_on" is null or "contracts_maintenance"."last_done_on" glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);
--> statement-breakpoint
CREATE INDEX `contracts_maintenance_household_idx` ON `contracts_maintenance` (`household_id`);--> statement-breakpoint
CREATE INDEX `contracts_maintenance_device_idx` ON `contracts_maintenance` (`device_id`);--> statement-breakpoint
CREATE TABLE `contracts_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`household_id` text NOT NULL,
	`contract_id` text,
	`device_id` text,
	`url` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`contract_id`) REFERENCES `contracts_contracts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`device_id`) REFERENCES `contracts_devices`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "contracts_photos_owner" CHECK(("contracts_photos"."contract_id" is null) <> ("contracts_photos"."device_id" is null))
);
--> statement-breakpoint
CREATE INDEX `contracts_photos_household_idx` ON `contracts_photos` (`household_id`);--> statement-breakpoint
CREATE INDEX `contracts_photos_contract_idx` ON `contracts_photos` (`contract_id`);--> statement-breakpoint
CREATE INDEX `contracts_photos_device_idx` ON `contracts_photos` (`device_id`);--> statement-breakpoint
CREATE TABLE `notes_items` (
	`id` text PRIMARY KEY NOT NULL,
	`note_id` text NOT NULL,
	`text` text NOT NULL,
	`done` integer NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`note_id`) REFERENCES `notes_notes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notes_items_note_idx` ON `notes_items` (`note_id`,`position`);--> statement-breakpoint
CREATE TABLE `notes_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`household_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`pinned` integer NOT NULL,
	`archived` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "notes_notes_kind" CHECK("notes_notes"."kind" in ('text', 'list'))
);
--> statement-breakpoint
CREATE INDEX `notes_notes_household_idx` ON `notes_notes` (`household_id`);--> statement-breakpoint
CREATE TABLE `pantry_items` (
	`id` text PRIMARY KEY NOT NULL,
	`household_id` text NOT NULL,
	`name` text NOT NULL,
	`quantity` real NOT NULL,
	`unit` text,
	`place` text NOT NULL,
	`best_before` text,
	`stored_on` text,
	`min_quantity` real,
	`note` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "pantry_items_quantity" CHECK("pantry_items"."quantity" >= 0),
	CONSTRAINT "pantry_items_min_quantity" CHECK("pantry_items"."min_quantity" is null or "pantry_items"."min_quantity" >= 0),
	CONSTRAINT "pantry_items_place" CHECK("pantry_items"."place" in ('freezer', 'fridge', 'pantry', 'cellar')),
	CONSTRAINT "pantry_items_best_before" CHECK("pantry_items"."best_before" is null or "pantry_items"."best_before" glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "pantry_items_stored_on" CHECK("pantry_items"."stored_on" is null or "pantry_items"."stored_on" glob '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);
--> statement-breakpoint
CREATE INDEX `pantry_items_household_idx` ON `pantry_items` (`household_id`);