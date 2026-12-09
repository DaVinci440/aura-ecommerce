import type { NextFunction, Request, RequestHandler, Response } from 'express';

type Bucket = { count: number; resetAt: number };
const rateLimitBuckets = new Map<string, Bucket>();
let lastCleanup = 0;

export function createRateLimiter(options: { windowMs: number; max: number; name: string }): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (now - lastCleanup > 60_000 || rateLimitBuckets.size > 20_000) {
      for (const [key, bucket] of rateLimitBuckets) if (bucket.resetAt <= now) rateLimitBuckets.delete(key);
      lastCleanup = now;
    }
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.name}:${ip}`;
    let bucket = rateLimitBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      if (!bucket && rateLimitBuckets.size >= 20_000) return res.status(503).json({ error: 'Request capacity is temporarily limited. Try again shortly.' });
      bucket = { count: 0, resetAt: now + options.windowMs };
      rateLimitBuckets.set(key, bucket);
    }
    bucket.count += 1;
    res.setHeader('RateLimit-Limit', String(options.max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, options.max - bucket.count)));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
    if (bucket.count > options.max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    return next();
  };
}

export const apiRateLimit = createRateLimiter({ name: 'api', windowMs: 15 * 60_000, max: 300 });
export const accountCreationRateLimit = createRateLimiter({ name: 'account-create', windowMs: 60 * 60_000, max: 5 });
export const orderRateLimit = createRateLimiter({ name: 'order-create', windowMs: 60 * 60_000, max: 8 });
export const orderTrackRateLimit = createRateLimiter({ name: 'order-track', windowMs: 15 * 60_000, max: 10 });
export const imageUploadRateLimit = createRateLimiter({ name: 'image-upload', windowMs: 60 * 60_000, max: 12 });
export const aiRateLimit = createRateLimiter({ name: 'ai', windowMs: 60 * 60_000, max: 20 });

let aiBudgetDay = new Date().toISOString().slice(0, 10);
let aiBudgetUsed = 0;
export const aiDailyBudgetLimit: RequestHandler = (_req, res, next) => {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== aiBudgetDay) { aiBudgetDay = today; aiBudgetUsed = 0; }
  const limit = Number(process.env.GEMINI_DAILY_REQUEST_LIMIT || 250);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100_000) return res.status(503).json({ error: 'AI request budget is not configured correctly.' });
  if (aiBudgetUsed >= limit) return res.status(429).json({ error: 'Daily AI request budget reached. Please try again tomorrow.' });
  aiBudgetUsed += 1;
  res.setHeader('X-AI-Daily-Requests-Remaining', String(limit - aiBudgetUsed));
  return next();
};

export function secureResponseHeaders(production: boolean): RequestHandler {
  return (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    if (production) {
      const supabaseOrigin = (() => {
        try { return new URL(process.env.SUPABASE_URL || '').origin; } catch { return ''; }
      })();
      const socketOrigin = supabaseOrigin.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
      res.setHeader('Strict-Transport-Security', 'max-age=31536000');
      res.setHeader('Content-Security-Policy', [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self' https://checkout.paystack.com",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        `connect-src 'self' ${supabaseOrigin} ${socketOrigin}`,
        'upgrade-insecure-requests',
      ].join('; '));
    }
    next();
  };
}

function trustedDesktopUrl(url: URL) {
  return (url.protocol === 'tauri:' && url.hostname === 'localhost')
    || (url.protocol === 'http:' && url.hostname === 'tauri.localhost' && !url.port);
}

function trustedWebOrigins() {
  return [process.env.APP_URL, ...(process.env.TRUSTED_ORIGINS || '').split(',')]
    .flatMap(value => {
      const candidate = value?.trim();
      if (!candidate || candidate.startsWith('MY_')) return [];
      try {
        const url = new URL(candidate);
        return ['https:', 'http:'].includes(url.protocol) ? [url.origin] : [];
      } catch {
        return [];
      }
    });
}

export function corsForTrustedOrigins(req: Request, res: Response, next: NextFunction) {
  const origin = req.get('origin');
  if (!origin) return next();
  let parsed: URL;
  try { parsed = new URL(origin); } catch { return res.status(403).json({ error: 'Request origin is not allowed' }); }
  const allowed = new Set<string>(['tauri://localhost', 'http://tauri.localhost', ...trustedWebOrigins()]);
  if (process.env.NODE_ENV !== 'production') {
    for (const port of [3000, 3001, 5173, 5174, 5180, 5181]) { allowed.add(`http://localhost:${port}`); allowed.add(`http://127.0.0.1:${port}`); }
  }
  if (!allowed.has(parsed.origin) && !trustedDesktopUrl(parsed)) return res.status(403).json({ error: 'Request origin is not allowed' });
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,X-Requested-With');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
}

export function sameOriginForWrites(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next(); // server-to-server calls such as the verified Paystack webhook
  let originUrl: URL;
  try { originUrl = new URL(origin); } catch { return res.status(403).json({ error: 'Request origin is not allowed' }); }
  const allowed = new Set<string>(['tauri://localhost', 'http://tauri.localhost', ...trustedWebOrigins()]);
  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://localhost:3000');
    allowed.add('http://localhost:3001');
    allowed.add('http://localhost:5173');
    allowed.add('http://localhost:5174');
    allowed.add('http://127.0.0.1:3000');
    allowed.add('http://127.0.0.1:5173');
    allowed.add('http://127.0.0.1:5174');
  }
  const localDevelopmentOrigin = process.env.NODE_ENV !== 'production'
    && originUrl.protocol === 'http:'
    && ['localhost', '127.0.0.1', '[::1]'].includes(originUrl.hostname);
  if (!allowed.has(originUrl.origin) && !trustedDesktopUrl(originUrl) && !localDevelopmentOrigin) return res.status(403).json({ error: 'Request origin is not allowed' });
  return next();
}

export function validateRuntimeEnvironment(production: boolean) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || key.length < 40) throw new Error('SUPABASE_URL and a valid server-only SUPABASE_SERVICE_ROLE_KEY are required');
  let supabaseUrl: URL;
  try { supabaseUrl = new URL(url); } catch { throw new Error('SUPABASE_URL must be a valid URL'); }
  if (!['https:', 'http:'].includes(supabaseUrl.protocol) || (production && supabaseUrl.protocol !== 'https:')) {
    throw new Error('SUPABASE_URL must use HTTPS in production');
  }
  if (!production) return;
  const appUrl = process.env.APP_URL;
  if (!appUrl || appUrl.startsWith('MY_')) throw new Error('APP_URL must be configured for production');
  let publicUrl: URL;
  try { publicUrl = new URL(appUrl); } catch { throw new Error('APP_URL must be a valid public URL'); }
  if (publicUrl.protocol !== 'https:') throw new Error('APP_URL must use HTTPS in production');
  if (process.env.OWNER_SETUP_SECRET && process.env.OWNER_SETUP_SECRET.length < 32) {
    throw new Error('OWNER_SETUP_SECRET must be at least 32 characters in production, or unset after owner setup');
  }
  const paystackKey = process.env.PAYSTACK_SECRET_KEY;
  if (paystackKey && !/^sk_(test|live)_[A-Za-z0-9]+$/.test(paystackKey)) throw new Error('PAYSTACK_SECRET_KEY is not a valid server-side Paystack secret key');
}
