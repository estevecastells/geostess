CREATE TABLE `answers` (
	`id` text PRIMARY KEY NOT NULL,
	`room_code` text NOT NULL,
	`turn_number` integer NOT NULL,
	`player_id` text NOT NULL,
	`guess_json` text NOT NULL,
	`points` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_answers_room_turn` ON `answers` (`room_code`,`turn_number`);--> statement-breakpoint
CREATE INDEX `idx_answers_room_code` ON `answers` (`room_code`);--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`room_code` text NOT NULL,
	`token` text NOT NULL,
	`name` text NOT NULL,
	`seat` integer NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`last_seen` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_players_token` ON `players` (`token`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_players_room_seat` ON `players` (`room_code`,`seat`);--> statement-breakpoint
CREATE INDEX `idx_players_room_code` ON `players` (`room_code`);--> statement-breakpoint
CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`host_player_id` text NOT NULL,
	`status` text DEFAULT 'lobby' NOT NULL,
	`phase` text DEFAULT 'lobby' NOT NULL,
	`mode` text NOT NULL,
	`total_rounds` integer DEFAULT 5 NOT NULL,
	`radius_multiplier` real DEFAULT 1 NOT NULL,
	`hide_country_name` integer DEFAULT false NOT NULL,
	`current_round` integer DEFAULT 1 NOT NULL,
	`current_player_index` integer DEFAULT 0 NOT NULL,
	`question_key` text,
	`question_json` text,
	`result_json` text,
	`used_question_keys` text DEFAULT '[]' NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_rooms_updated_at` ON `rooms` (`updated_at`);--> statement-breakpoint
CREATE INDEX `idx_rooms_status` ON `rooms` (`status`);
--> statement-breakpoint
PRAGMA optimize;
