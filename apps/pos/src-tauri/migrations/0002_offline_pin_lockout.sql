CREATE TABLE IF NOT EXISTS offline_pin_attempts (email TEXT PRIMARY KEY, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until INTEGER);
