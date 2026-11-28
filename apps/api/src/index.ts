import { createApp } from './app';
import type { Env } from './types';
import { cleanupRateLimits } from './lib/rate-limit';

const app = createApp();

export default {
  fetch: app.fetch,
  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<void> {
    ctx.waitUntil(cleanupRateLimits(env.DB));
  },
} satisfies ExportedHandler<Env>;
