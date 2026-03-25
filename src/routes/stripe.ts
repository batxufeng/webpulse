import { Hono } from 'hono';
import { Env } from '../checkers/types';
import { type AuthVars } from '../middleware/auth';

const stripe = new Hono<{ Bindings: Env; Variables: AuthVars }>();

const PLAN_NAMES: Record<string, string> = {
  pro: 'WebPulse Pro',
  business: 'WebPulse Business',
  agency: 'WebPulse Agency',
};

// POST /api/stripe/checkout
stripe.post('/checkout', async (c) => {
  const userId = c.get('userId');
  const userEmail = c.get('userEmail');

  if (!userId || !userEmail) {
    return c.json({ error: 'Please log in first.' }, 401);
  }

  const body = await c.req.json<{ plan: string }>().catch(() => null);
  if (!body?.plan || !PLAN_NAMES[body.plan]) {
    return c.json({ error: 'Invalid plan.' }, 400);
  }

  const priceId =
    body.plan === 'pro' ? c.env.STRIPE_PRICE_PRO
    : body.plan === 'business' ? c.env.STRIPE_PRICE_BUSINESS
    : c.env.STRIPE_PRICE_AGENCY;

  const origin = new URL(c.req.url).origin;

  const params = new URLSearchParams({
    'mode': 'subscription',
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    'customer_email': userEmail,
    'client_reference_id': userId,
    'success_url': `${origin}/dashboard.html?upgraded=1`,
    'cancel_url': `${origin}/pricing.html`,
    'metadata[user_id]': userId,
    'metadata[plan]': body.plan,
  });

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${c.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  const session = await res.json() as any;

  if (!res.ok) {
    console.error('Stripe error:', session);
    return c.json({ error: 'Failed to create checkout session.' }, 500);
  }

  return c.json({ checkout_url: session.url });
});

// POST /api/stripe/webhook
stripe.post('/webhook', async (c) => {
  const signature = c.req.header('stripe-signature');
  if (!signature) {
    return c.json({ error: 'No signature' }, 400);
  }

  const body = await c.req.text();

  // Verify Stripe signature
  const valid = await verifyStripeSignature(body, signature, c.env.STRIPE_WEBHOOK_SECRET);
  if (!valid) {
    return c.json({ error: 'Invalid signature' }, 400);
  }

  const event = JSON.parse(body) as any;

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const userId = session.metadata?.user_id || session.client_reference_id;
    const plan = session.metadata?.plan;

    if (userId && plan) {
      await c.env.DB.prepare(
        `UPDATE users SET plan = ?, stripe_customer_id = ?, updated_at = datetime('now') WHERE id = ?`
      ).bind(plan, session.customer, userId).run();
    }
  }

  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object;
    await c.env.DB.prepare(
      `UPDATE users SET plan = 'free', stripe_subscription_id = NULL, updated_at = datetime('now')
       WHERE stripe_customer_id = ?`
    ).bind(sub.customer).run();
  }

  if (event.type === 'customer.subscription.updated') {
    const sub = event.data.object;
    if (sub.status === 'active') {
      await c.env.DB.prepare(
        `UPDATE users SET stripe_subscription_id = ?, updated_at = datetime('now')
         WHERE stripe_customer_id = ?`
      ).bind(sub.id, sub.customer).run();
    }
  }

  return c.json({ received: true });
});

// Stripe webhook signature verification using Web Crypto API
async function verifyStripeSignature(
  payload: string,
  header: string,
  secret: string
): Promise<boolean> {
  try {
    const parts = header.split(',').reduce((acc, part) => {
      const [k, v] = part.split('=');
      acc[k.trim()] = v?.trim();
      return acc;
    }, {} as Record<string, string>);

    const timestamp = parts['t'];
    const sig = parts['v1'];
    if (!timestamp || !sig) return false;

    // Reject if older than 5 minutes
    if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

    const signedPayload = `${timestamp}.${payload}`;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const signature = await crypto.subtle.sign('HMAC', key, enc.encode(signedPayload));
    const expected = Array.from(new Uint8Array(signature))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    return expected === sig;
  } catch {
    return false;
  }
}

export default stripe;
