import { Hono } from 'hono';
import { Env } from './checkers/types';
import { corsMiddleware } from './middleware/cors';
import { rateLimitMiddleware } from './middleware/rate-limit';
import { optionalAuth, requireAuth } from './middleware/auth';
import scanRoute from './routes/scan';
import reportRoute from './routes/report';
import recentRoute from './routes/recent';
import authRoute from './routes/auth';
import historyRoute from './routes/history';
import stripeRoute from './routes/stripe';

const app = new Hono<{ Bindings: Env }>();

// CORS for API routes
app.use('/api/*', corsMiddleware);

// OPTIONS preflight
app.options('/api/*', (c) => new Response(null, { status: 204 }));

// Optional auth on scan (identifies user if logged in)
app.use('/api/scan', optionalAuth);

// Rate limit on scan endpoint
app.use('/api/scan', rateLimitMiddleware);

// Auth routes (no auth required)
app.route('/api/auth', authRoute);

// API routes
app.route('/api/scan', scanRoute);
app.route('/api/report', reportRoute);
app.route('/api/recent', recentRoute);

// Protected routes
app.use('/api/history/*', optionalAuth);
app.route('/api/history', historyRoute);

// Auth required for /me
app.use('/api/auth/me', requireAuth);

// Stripe routes
app.use('/api/stripe/checkout', requireAuth);
app.route('/api/stripe', stripeRoute);

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', version: '2.0.0' }));

// Serve static assets for non-API routes
app.all('*', async (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
