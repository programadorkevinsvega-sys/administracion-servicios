import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../types';
import { consumeRateLimit, type RateLimitOptions } from '../lib/rate-limit';

export function rateLimit(options: RateLimitOptions) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const user = c.get('user');
    const identity = user?.email ?? c.req.header('cf-connecting-ip') ?? 'unknown';
    const result = await consumeRateLimit(c.env.DB, identity, options);

    c.header('X-RateLimit-Limit', String(options.limit));
    c.header('X-RateLimit-Remaining', String(result.remaining));
    c.header('X-RateLimit-Reset', String(result.resetAtEpochSeconds));

    if (!result.allowed) {
      c.header('Retry-After', String(result.retryAfterSeconds));
      return c.json(
        { error: 'rate_limited', retryAfterSeconds: result.retryAfterSeconds },
        429,
      );
    }

    await next();
  });
}
