CREATE TABLE `icon` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`name` text,
	`format` text NOT NULL,
	`picked_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `icon_name_unique` ON `icon` (`name`);