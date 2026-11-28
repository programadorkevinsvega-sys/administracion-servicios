import { Hono } from 'hono';
import { logger } from 'hono/logger';
import type { AppEnv } from './types';
import { accessAuth } from './middleware/access';
import { securityHeaders } from './middleware/security';
import { rateLimit } from './middleware/rate-limit';
import { accountsRoutes } from './routes/accounts';
import { platformsRoutes } from './routes/platforms';
import { limitsRoutes } from './routes/limits';
import { dashboardRoutes } from './routes/dashboard';
import { projectsRoutes } from './routes/projects';
import { systemRoutes } from './routes/system';

export function createApp() {
  const app = new Hono<AppEnv>();

  app.use('*', logger());

  app.use('*', async (c, next) => {
    const allowed = (c.env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const origin = c.req.header('Origin');

    if (origin && allowed.includes(origin)) {
      c.header('Access-Control-Allow-Origin', origin);
      c.header('Vary', 'Origin');
      c.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      c.header('Access-Control-Allow-Headers', 'Content-Type,Cf-Access-Jwt-Assertion');
      c.header('Access-Control-Max-Age', '86400');
    }

    if (c.req.method === 'OPTIONS') {
      return c.body(null, 204);
    }

    await next();
  });

  app.use('*', securityHeaders);

  app.get('/health', (c) =>
    c.json({ ok: true, service: 'cuentas-api', ts: new Date().toISOString() }),
  );

  app.use('/api/*', accessAuth);
  app.use('/api/*', rateLimit({ limit: 120, windowSeconds: 60, scope: 'api' }));

  app.route('/api', systemRoutes);
  app.route('/api/accounts', accountsRoutes);
  app.route('/api/platforms', platformsRoutes);
  app.route('/api/limits', limitsRoutes);
  app.route('/api/projects', projectsRoutes);
  app.route('/api/dashboard', dashboardRoutes);

  app.onError((err, c) => {
    console.error(
      JSON.stringify({
        level: 'error',
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
      }),
    );
    return c.json({ error: 'internal_error' }, 500);
  });

  app.notFound((c) => c.json({ error: 'not_found' }, 404));

  return app;
}
