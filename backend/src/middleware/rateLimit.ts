import type { MiddlewareHandler } from 'hono';

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
}

export function createRateLimiter({ windowMs, maxRequests }: RateLimitOptions): MiddlewareHandler {
  const hits = new Map<string, number[]>();
  let requestCounter = 0;

  return async (c, next) => {
    const forwardedFor = c.req.header('x-forwarded-for');
    const clientIp =
      forwardedFor?.split(',')[0]?.trim() ||
      c.req.header('cf-connecting-ip') ||
      c.req.header('x-real-ip') ||
      'local';

    const now = Date.now();
    const cutoff = now - windowMs;

    // Periodically prune expired IP buckets to keep memory bounded
    requestCounter += 1;
    if (requestCounter % 200 === 0) {
      for (const [ip, timestamps] of hits.entries()) {
        const active = timestamps.filter((ts) => ts > cutoff);
        if (active.length === 0) {
          hits.delete(ip);
        } else {
          hits.set(ip, active);
        }
      }
    }

    const recent = (hits.get(clientIp) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      c.header('Retry-After', String(retryAfterSeconds));
      return c.json(
        {
          message: 'Too many requests from this address. Please wait a moment and try again.',
        },
        429,
      );
    }

    recent.push(now);
    hits.set(clientIp, recent);
    await next();
  };
}
