import { MiddlewareHandler } from 'hono';
import { Env } from '../checkers/types';
import { verifyToken } from '../utils/auth';

// Optional auth: sets user info if token present, doesn't block if not
export const optionalAuth: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const authHeader = c.req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const payload = await verifyToken(token);
    if (payload) {
      c.req.raw.headers.set('x-user-id', payload.userId);
      c.req.raw.headers.set('x-user-email', payload.email);
      c.req.raw.headers.set('x-user-plan', payload.plan);
    }
  }
  await next();
};

// Required auth: blocks if no valid token
export const requireAuth: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const authHeader = c.req.header('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Authentication required. Please log in.' }, 401);
  }

  const token = authHeader.slice(7);
  const payload = await verifyToken(token);
  if (!payload) {
    return c.json({ error: 'Invalid or expired token. Please log in again.' }, 401);
  }

  c.req.raw.headers.set('x-user-id', payload.userId);
  c.req.raw.headers.set('x-user-email', payload.email);
  c.req.raw.headers.set('x-user-plan', payload.plan);
  await next();
};
