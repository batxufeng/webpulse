import { Hono } from 'hono';
import { Env } from '../checkers/types';
import { type AuthVars } from '../middleware/auth';
import { getUserHistory, getUrlHistory } from '../db/queries';

const history = new Hono<{ Bindings: Env; Variables: AuthVars }>();

// GET /api/history - user's scan history (requires auth)
history.get('/', async (c) => {
  const userId = c.get('userId');
  if (!userId) {
    return c.json({ error: 'Authentication required.' }, 401);
  }

  const scans = await getUserHistory(c.env.DB, userId);
  return c.json({ scans });
});

// GET /api/history/compare?url=... - before/after comparison for a URL
history.get('/compare', async (c) => {
  const userId = c.get('userId');
  if (!userId) {
    return c.json({ error: 'Authentication required. Sign up to track your scan history.' }, 401);
  }

  const userPlan = c.get('userPlan') || 'free';
  if (userPlan === 'free') {
    return c.json({
      error: 'upgrade_required',
      message: 'Score history and comparison is a Pro feature. Upgrade to see how your site improves over time.',
      upgrade_url: '/pricing.html',
    }, 403);
  }

  const url = c.req.query('url');
  if (!url) {
    return c.json({ error: 'URL parameter is required.' }, 400);
  }

  const history = await getUrlHistory(c.env.DB, url, userId);
  return c.json({ url, history });
});

export default history;
