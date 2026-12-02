CREATE TABLE `widget` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`size` text NOT NULL,
	`position` integer NOT NULL,
	`settings` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`removed_at` integer
);
--> statement-breakpoint
CREATE INDEX `widget_order` ON `widget` (`removed_at`,`position`);