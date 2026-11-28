import { nowIso } from './time';

export interface RateLimitOptions {
  limit: number;
  windowSeconds: number;
  scope: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAtEpochSeconds: number;
}

export async function consumeRateLimit(
  db: D1Database,
  identity: string,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = options.windowSeconds * 1000;
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const key = `${options.scope}:${identity}:${windowStart}`;

  await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count, updated_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT (key) DO UPDATE SET
         count = count + 1,
         updated_at = excluded.updated_at`,
    )
    .bind(key, windowStart, nowIso())
    .run();

  const row = await db
    .prepare('SELECT count FROM rate_limits WHERE key = ?')
    .bind(key)
    .first<{ count: number }>();

  const count = row?.count ?? 1;
  const resetAt = windowStart + windowMs;

  return {
    allowed: count <= options.limit,
    remaining: Math.max(options.limit - count, 0),
    retryAfterSeconds: Math.max(Math.ceil((resetAt - now) / 1000), 1),
    resetAtEpochSeconds: Math.floor(resetAt / 1000),
  };
}

export async function cleanupRateLimits(
  db: D1Database,
  olderThanMs = 3_600_000,
): Promise<void> {
  await db
    .prepare('DELETE FROM rate_limits WHERE window_start < ?')
    .bind(Date.now() - olderThanMs)
    .run();
}
