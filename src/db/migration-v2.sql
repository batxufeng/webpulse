-- V2: Users + Plans + Scan Usage

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_stripe ON users(stripe_customer_id);

-- Monthly scan usage tracking
CREATE TABLE IF NOT EXISTS scan_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  ip_hash TEXT,
  month TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  UNIQUE(user_id, month),
  UNIQUE(ip_hash, month)
);

-- Add user_id to reports for scan history
ALTER TABLE reports ADD COLUMN user_id TEXT;
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id, created_at);
