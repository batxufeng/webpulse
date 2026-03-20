import { Hono } from 'hono';
import { Env } from '../checkers/types';
import { getUserHistory, getUrlHistory } from '../db/queries';

const history = new Hono<{ Bindings: Env }>();

// GET /api/history - user's scan history (requires auth)
history.get('/', async (c) => {
  const userId = c.req.header('x-user-id');
  if (!userId) {
    return c.json({ error: 'Authentication required.' }, 401);
  }

  const scans = await getUserHistory(c.env.DB, userId);
  return c.json({ scans });
});

// GET /api/history/compare?url=... - before/after comparison for a URL
history.get('/compare', async (c) => {
  const userId = c.req.header('x-user-id');
  if (!userId) {
    return c.json({ error: 'Authentication required. Sign up to track your scan history.' }, 401);
  }

  const userPlan = c.req.header('x-user-plan') || 'free';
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
