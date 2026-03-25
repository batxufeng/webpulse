import { Hono } from 'hono';
import { Env, ScanResult } from '../checkers/types';
import { type AuthVars } from '../middleware/auth';
import { validateUrl, hashUrl, hashIp } from '../utils/url';
import { generateId } from '../utils/id';
import { fetchPage } from '../utils/fetch-page';
import { checkPerformance } from '../checkers/performance';
import { checkSEO } from '../checkers/seo';
import { checkSecurity } from '../checkers/security';
import { checkAccessibility } from '../checkers/accessibility';
import { saveReport, getCachedReport } from '../db/queries';

const PLAN_LIMITS: Record<string, number> = {
  free: 5,
  pro: 50,
  business: 9999,
  agency: 9999,
};

const scan = new Hono<{ Bindings: Env; Variables: AuthVars }>();

scan.post('/', async (c) => {
  const body = await c.req.json<{ url: string }>().catch(() => null);

  if (!body?.url) {
    return c.json({ error: 'invalid_url', message: 'Please provide a URL in the request body.' }, 400);
  }

  const validation = validateUrl(body.url);
  if (!validation.valid) {
    return c.json({ error: 'invalid_url', message: validation.error }, 400);
  }

  const url = validation.url;
  const urlHash = await hashUrl(url);

  // Check cache: same URL scanned within 5 minutes (cached scans don't count toward quota)
  try {
    const cached = await getCachedReport(c.env.DB, urlHash);
    if (cached) {
      return c.json({
        id: cached.id,
        status: 'complete',
        url: cached.url,
        scores: cached.scores,
        report_url: `/report/${cached.id}`,
        created_at: cached.created_at,
        cached: true,
      });
    }
  } catch {
    // DB not available, continue without cache
  }

  // Check scan quota
  const userId = c.get('userId') || null;
  const userPlan = c.get('userPlan') || 'free';
  const ip = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || 'unknown';
  const ipH = await hashIp(ip);
  const month = new Date().toISOString().slice(0, 7);
  const limit = PLAN_LIMITS[userPlan] || 5;

  try {
    const quotaCheck = await checkQuota(c.env.DB, userId, ipH, month, limit);
    if (!quotaCheck.allowed) {
      return c.json({
        error: 'quota_exceeded',
        message: userId
          ? `You've used all ${limit} scans for this month. Upgrade your plan for more scans.`
          : `You've used all ${limit} free scans this month. Sign up or log in for more.`,
        usage: quotaCheck.used,
        limit,
        upgrade_url: '/pricing.html',
      }, 429);
    }
  } catch {
    // Quota check failed, allow scan (fail open for MVP)
  }

  // Fetch page
  let page;
  try {
    page = await fetchPage(url);
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return c.json({ error: 'timeout', message: 'The site took too long to respond. It might be down or very slow.' }, 504);
    }
    return c.json({ error: 'unreachable', message: "We couldn't reach that site. Please check the URL and try again." }, 502);
  }

  const startTime = Date.now();

  // Run all four checkers
  const performance = checkPerformance(page);
  const seo = checkSEO(page);
  const security = checkSecurity(page);
  const accessibility = checkAccessibility(page);

  const overallScore = Math.round((performance.score + seo.score + security.score + accessibility.score) / 4);
  const scanDuration = Date.now() - startTime + page.ttfb;

  const report: ScanResult = {
    id: generateId(),
    url: page.url,
    scores: {
      overall: overallScore,
      performance: performance.score,
      seo: seo.score,
      security: security.score,
      accessibility: accessibility.score,
    },
    details: { performance, seo, security, accessibility },
    meta: {
      scan_duration_ms: scanDuration,
      scan_region: (c.req.header('cf-ipcountry') || 'unknown'),
      html_size_bytes: page.htmlSizeBytes,
    },
    created_at: new Date().toISOString(),
  };

  // Save to D1 with user_id
  try {
    await saveReport(c.env.DB, report, urlHash, ipH, userId);
    await incrementUsage(c.env.DB, userId, ipH, month);
  } catch {
    // DB write failure is non-critical
  }

  return c.json({
    id: report.id,
    status: 'complete',
    url: report.url,
    scores: report.scores,
    report_url: `/report/${report.id}`,
    created_at: report.created_at,
  });
});

async function checkQuota(
  db: D1Database, userId: string | null, ipHash: string, month: string, limit: number
): Promise<{ allowed: boolean; used: number }> {
  let used = 0;

  if (userId) {
    const row = await db.prepare(
      'SELECT count FROM scan_usage WHERE user_id = ? AND month = ?'
    ).bind(userId, month).first<{ count: number }>();
    used = row?.count || 0;
  } else {
    const row = await db.prepare(
      'SELECT count FROM scan_usage WHERE ip_hash = ? AND month = ? AND user_id IS NULL'
    ).bind(ipHash, month).first<{ count: number }>();
    used = row?.count || 0;
  }

  return { allowed: used < limit, used };
}

async function incrementUsage(
  db: D1Database, userId: string | null, ipHash: string, month: string
) {
  if (userId) {
    await db.prepare(
      `INSERT INTO scan_usage (user_id, ip_hash, month, count) VALUES (?, ?, ?, 1)
       ON CONFLICT(user_id, month) DO UPDATE SET count = count + 1`
    ).bind(userId, ipHash, month).run();
  } else {
    await db.prepare(
      `INSERT INTO scan_usage (user_id, ip_hash, month, count) VALUES (NULL, ?, ?, 1)
       ON CONFLICT(ip_hash, month) DO UPDATE SET count = count + 1`
    ).bind(ipHash, month).run();
  }
}

export default scan;
