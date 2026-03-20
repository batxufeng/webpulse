import { MiddlewareHandler } from 'hono';
import { Env } from '../checkers/types';

// In-memory rate limiter (per Worker instance)
const ipCounts = new Map<string, { count: number; resetAt: number }>();

const IP_LIMIT_PER_MINUTE = 5;
const IP_LIMIT_PER_HOUR = 20;

export const rateLimitMiddleware: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const ip = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || 'unknown';
  const now = Date.now();
  const key = `ip:${ip}`;

  const entry = ipCounts.get(key);
  if (entry) {
    if (now > entry.resetAt) {
      // Reset window
      ipCounts.set(key, { count: 1, resetAt: now + 60000 });
    } else if (entry.count >= IP_LIMIT_PER_MINUTE) {
      return c.json({
        error: 'rate_limited',
        message: "You're scanning too fast! Please wait a moment and try again.",
        retry_after: Math.ceil((entry.resetAt - now) / 1000),
      }, 429);
    } else {
      entry.count++;
    }
  } else {
    ipCounts.set(key, { count: 1, resetAt: now + 60000 });
  }

  // Cleanup old entries periodically
  if (ipCounts.size > 10000) {
    for (const [k, v] of ipCounts) {
      if (now > v.resetAt) ipCounts.delete(k);
    }
  }

  await next();
};
