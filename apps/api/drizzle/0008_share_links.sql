CREATE TABLE `share_links` (
	`token` text PRIMARY KEY NOT NULL,
	`household_id` text NOT NULL,
	`module_id` text NOT NULL,
	`entity_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `share_links_entity_unique` ON `share_links` (`module_id`,`entity_id`);--> statement-breakpoint
CREATE INDEX `share_links_household_idx` ON `share_links` (`household_id`,`module_id`);