import { Hono } from 'hono';
import { Env } from '../checkers/types';
import { type AuthVars } from '../middleware/auth';
import { hashPassword, createToken, generateUserId } from '../utils/auth';

const auth = new Hono<{ Bindings: Env; Variables: AuthVars }>();

// POST /api/auth/register
auth.post('/register', async (c) => {
  const body = await c.req.json<{ email: string; password: string }>().catch(() => null);

  if (!body?.email || !body?.password) {
    return c.json({ error: 'Email and password are required.' }, 400);
  }

  const email = body.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: 'Please provide a valid email address.' }, 400);
  }

  if (body.password.length < 6) {
    return c.json({ error: 'Password must be at least 6 characters.' }, 400);
  }

  // Check if email exists
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    return c.json({ error: 'An account with this email already exists.' }, 409);
  }

  const userId = generateUserId();
  const pwHash = await hashPassword(body.password);

  await c.env.DB.prepare(
    'INSERT INTO users (id, email, password_hash, plan) VALUES (?, ?, ?, ?)'
  ).bind(userId, email, pwHash, 'free').run();

  const token = await createToken({ userId, email, plan: 'free' });

  return c.json({
    token,
    user: { id: userId, email, plan: 'free' },
  });
});

// POST /api/auth/login
auth.post('/login', async (c) => {
  const body = await c.req.json<{ email: string; password: string }>().catch(() => null);

  if (!body?.email || !body?.password) {
    return c.json({ error: 'Email and password are required.' }, 400);
  }

  const email = body.email.trim().toLowerCase();
  const pwHash = await hashPassword(body.password);

  const user = await c.env.DB.prepare(
    'SELECT id, email, plan FROM users WHERE email = ? AND password_hash = ?'
  ).bind(email, pwHash).first<{ id: string; email: string; plan: string }>();

  if (!user) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }

  const token = await createToken({ userId: user.id, email: user.email, plan: user.plan });

  return c.json({
    token,
    user: { id: user.id, email: user.email, plan: user.plan },
  });
});

// GET /api/auth/me - get current user info
auth.get('/me', async (c) => {
  // Auth is checked by middleware, userId is set in context
  const userId = c.get('userId');
  if (!userId) {
    return c.json({ error: 'Not authenticated.' }, 401);
  }

  const user = await c.env.DB.prepare(
    'SELECT id, email, plan, created_at FROM users WHERE id = ?'
  ).bind(userId).first<{ id: string; email: string; plan: string; created_at: string }>();

  if (!user) {
    return c.json({ error: 'User not found.' }, 404);
  }

  // Get scan usage for current month
  const month = new Date().toISOString().slice(0, 7); // YYYY-MM
  const usage = await c.env.DB.prepare(
    'SELECT count FROM scan_usage WHERE user_id = ? AND month = ?'
  ).bind(userId, month).first<{ count: number }>();

  const limits: Record<string, number> = { free: 5, pro: 50, business: 9999, agency: 9999 };
  const limit = limits[user.plan] || 5;

  return c.json({
    user: { id: user.id, email: user.email, plan: user.plan, created_at: user.created_at },
    usage: { scans_used: usage?.count || 0, scans_limit: limit, month },
  });
});

export default auth;
