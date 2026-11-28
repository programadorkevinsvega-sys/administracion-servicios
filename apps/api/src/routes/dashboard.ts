import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { buildDashboard } from '../data/dashboard';

export const dashboardRoutes = new Hono<AppEnv>();

dashboardRoutes.get('/', async (c) => {
  const dashboard = await buildDashboard(c.env.DB);
  return c.json(dashboard);
});
