import { ScanResult } from '../checkers/types';

export async function saveReport(db: D1Database, report: ScanResult, urlHash: string, ipHash: string, userId?: string | null) {
  await db.prepare(
    `INSERT INTO reports (id, url, url_hash, overall_score, perf_score, seo_score, security_score, a11y_score, details, scan_duration_ms, scan_region, ip_hash, user_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    report.id,
    report.url,
    urlHash,
    report.scores.overall,
    report.scores.performance,
    report.scores.seo,
    report.scores.security,
    report.scores.accessibility,
    JSON.stringify(report.details),
    report.meta.scan_duration_ms,
    report.meta.scan_region,
    ipHash,
    userId || null,
    report.created_at
  ).run();
}

export async function getReport(db: D1Database, id: string): Promise<ScanResult | null> {
  const row = await db.prepare(
    'SELECT * FROM reports WHERE id = ?'
  ).bind(id).first<any>();

  if (!row) return null;

  return {
    id: row.id,
    url: row.url,
    scores: {
      overall: row.overall_score,
      performance: row.perf_score,
      seo: row.seo_score,
      security: row.security_score,
      accessibility: row.a11y_score,
    },
    details: JSON.parse(row.details),
    meta: {
      scan_duration_ms: row.scan_duration_ms,
      scan_region: row.scan_region || 'unknown',
      html_size_bytes: 0,
    },
    created_at: row.created_at,
  };
}

export async function getRecentScans(db: D1Database, limit = 10) {
  const { results } = await db.prepare(
    'SELECT id, url, overall_score, created_at FROM reports ORDER BY created_at DESC LIMIT ?'
  ).bind(limit).all<any>();

  return results.map((r: any) => ({
    id: r.id,
    url: r.url,
    overall_score: r.overall_score,
    scanned_at: r.created_at,
  }));
}

export async function getCachedReport(db: D1Database, urlHash: string, withinMinutes = 5): Promise<ScanResult | null> {
  const row = await db.prepare(
    `SELECT * FROM reports WHERE url_hash = ? AND created_at > datetime('now', '-' || ? || ' minutes') ORDER BY created_at DESC LIMIT 1`
  ).bind(urlHash, withinMinutes).first<any>();

  if (!row) return null;

  return {
    id: row.id,
    url: row.url,
    scores: {
      overall: row.overall_score,
      performance: row.perf_score,
      seo: row.seo_score,
      security: row.security_score,
      accessibility: row.a11y_score,
    },
    details: JSON.parse(row.details),
    meta: {
      scan_duration_ms: row.scan_duration_ms,
      scan_region: row.scan_region || 'unknown',
      html_size_bytes: 0,
    },
    created_at: row.created_at,
  };
}

// User scan history
export async function getUserHistory(db: D1Database, userId: string, limit = 50) {
  const { results } = await db.prepare(
    'SELECT id, url, overall_score, perf_score, seo_score, security_score, a11y_score, created_at FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT ?'
  ).bind(userId, limit).all<any>();

  return results.map((r: any) => ({
    id: r.id,
    url: r.url,
    scores: {
      overall: r.overall_score,
      performance: r.perf_score,
      seo: r.seo_score,
      security: r.security_score,
      accessibility: r.a11y_score,
    },
    scanned_at: r.created_at,
  }));
}

// URL history for before/after comparison
export async function getUrlHistory(db: D1Database, url: string, userId: string, limit = 10) {
  const { results } = await db.prepare(
    'SELECT id, overall_score, perf_score, seo_score, security_score, a11y_score, created_at FROM reports WHERE url = ? AND user_id = ? ORDER BY created_at DESC LIMIT ?'
  ).bind(url, userId, limit).all<any>();

  return results.map((r: any) => ({
    id: r.id,
    scores: {
      overall: r.overall_score,
      performance: r.perf_score,
      seo: r.seo_score,
      security: r.security_score,
      accessibility: r.a11y_score,
    },
    scanned_at: r.created_at,
  }));
}
