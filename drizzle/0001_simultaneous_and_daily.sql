ALTER TABLE `rooms` ADD COLUMN `turn_mode` text DEFAULT 'turns' NOT NULL;
--> statement-breakpoint
ALTER TABLE `rooms` ADD COLUMN `turn_seconds` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `rooms` ADD COLUMN `region` text DEFAULT 'all' NOT NULL;
--> statement-breakpoint
ALTER TABLE `rooms` ADD COLUMN `question_started_at` integer;
--> statement-breakpoint
CREATE TABLE `round_guesses` (
	`id` text PRIMARY KEY NOT NULL,
	`room_code` text NOT NULL,
	`round_number` integer NOT NULL,
	`player_id` text NOT NULL,
	`guess_json` text NOT NULL,
	`points` integer NOT NULL,
	`distance` real,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_round_guesses_unique` ON `round_guesses` (`room_code`,`round_number`,`player_id`);
--> statement-breakpoint
CREATE INDEX `idx_round_guesses_room_round` ON `round_guesses` (`room_code`,`round_number`);
--> statement-breakpoint
CREATE TABLE `daily_scores` (
	`id` text PRIMARY KEY NOT NULL,
	`date_key` text NOT NULL,
	`score` integer NOT NULL,
	`max_score` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_daily_scores_date_key` ON `daily_scores` (`date_key`);
