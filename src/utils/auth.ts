// Simple JWT-like token using Web Crypto API (no external deps)

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder();

// Use a fixed secret - in production, use Workers Secrets
const JWT_SECRET = 'webpulse_jwt_secret_v1_change_in_prod';

export interface TokenPayload {
  userId: string;
  email: string;
  plan: string;
  exp: number;
}

export async function hashPassword(password: string): Promise<string> {
  const data = ENCODER.encode(password + '_webpulse_salt_v1');
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function createToken(payload: Omit<TokenPayload, 'exp'>): Promise<string> {
  const tokenPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
  };

  const payloadStr = btoa(JSON.stringify(tokenPayload));
  const signature = await sign(payloadStr);
  return `${payloadStr}.${signature}`;
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const [payloadStr, signature] = token.split('.');
    if (!payloadStr || !signature) return null;

    const expectedSig = await sign(payloadStr);
    if (signature !== expectedSig) return null;

    const payload: TokenPayload = JSON.parse(atob(payloadStr));
    if (payload.exp < Date.now()) return null;

    return payload;
  } catch {
    return null;
  }
}

async function sign(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    ENCODER.encode(JWT_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, ENCODER.encode(data));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function generateUserId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  let result = 'usr_';
  for (const byte of array) {
    result += chars[byte % chars.length];
  }
  return result;
}
