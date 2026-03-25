import { MiddlewareHandler } from 'hono';
import { Env } from '../checkers/types';
import { verifyToken } from '../utils/auth';

// Context variables for auth
export type AuthVars = {
  userId: string;
  userEmail: string;
  userPlan: string;
};

// Optional auth: sets user info if token present, doesn't block if not
export const optionalAuth: MiddlewareHandler<{ Bindings: Env; Variables: AuthVars }> = async (c, next) => {
  const authHeader = c.req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const payload = await verifyToken(token);
    if (payload) {
      c.set('userId', payload.userId);
      c.set('userEmail', payload.email);
      c.set('userPlan', payload.plan);
    }
  }
  await next();
};

// Required auth: blocks if no valid token
export const requireAuth: MiddlewareHandler<{ Bindings: Env; Variables: AuthVars }> = async (c, next) => {
  const authHeader = c.req.header('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Authentication required. Please log in.' }, 401);
  }

  const token = authHeader.slice(7);
  const payload = await verifyToken(token);
  if (!payload) {
    return c.json({ error: 'Invalid or expired token. Please log in again.' }, 401);
  }

  c.set('userId', payload.userId);
  c.set('userEmail', payload.email);
  c.set('userPlan', payload.plan);
  await next();
};
