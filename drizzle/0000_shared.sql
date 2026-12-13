CREATE TABLE devices (id TEXT PRIMARY KEY, seen INTEGER NOT NULL, revision TEXT NOT NULL, ready INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE commands (id TEXT PRIMARY KEY, created INTEGER NOT NULL, start_at INTEGER NOT NULL, revision TEXT NOT NULL, targets TEXT NOT NULL);
