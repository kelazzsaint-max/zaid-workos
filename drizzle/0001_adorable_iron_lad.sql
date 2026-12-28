CREATE TABLE `login_attempt` (
	`email` text NOT NULL,
	`ip` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`window_start` text NOT NULL,
	PRIMARY KEY(`email`, `ip`)
);
