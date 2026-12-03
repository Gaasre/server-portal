CREATE TABLE `widget_secret` (
	`widget_id` text PRIMARY KEY NOT NULL,
	`api_key` text NOT NULL,
	`set_at` integer NOT NULL,
	FOREIGN KEY (`widget_id`) REFERENCES `widget`(`id`) ON UPDATE no action ON DELETE cascade
);
