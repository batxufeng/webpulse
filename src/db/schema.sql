CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  url_hash TEXT NOT NULL,
  overall_score INTEGER NOT NULL,
  perf_score INTEGER NOT NULL,
  seo_score INTEGER NOT NULL,
  security_score INTEGER NOT NULL,
  a11y_score INTEGER NOT NULL,
  details TEXT NOT NULL,
  scan_duration_ms INTEGER,
  scan_region TEXT,
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_reports_url_hash ON reports(url_hash);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at);
CREATE INDEX IF NOT EXISTS idx_reports_ip_hash ON reports(ip_hash, created_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL DEFAULT (datetime('now'))
);
