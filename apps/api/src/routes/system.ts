import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { nowIso } from '../lib/time';

export const systemRoutes = new Hono<AppEnv>();

interface AuditRow {
  id: string;
  actor: string;
  action: string;
  entity: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

function parseDetails(value: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

systemRoutes.get('/me', (c) => c.json({ user: c.get('user') }));

systemRoutes.get('/audit', async (c) => {
  const requested = Number(c.req.query('limit') ?? 100);
  const limit = Number.isFinite(requested)
    ? Math.min(Math.max(Math.trunc(requested), 1), 500)
    : 100;

  const { results } = await c.env.DB.prepare(
    'SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?',
  )
    .bind(limit)
    .all<AuditRow>();

  return c.json({
    entries: (results ?? []).map((row) => ({
      id: row.id,
      actor: row.actor,
      action: row.action,
      entity: row.entity,
      entityId: row.entity_id,
      details: parseDetails(row.details),
      createdAt: row.created_at,
    })),
  });
});

systemRoutes.get('/export', async (c) => {
  const db = c.env.DB;

  const [accounts, platforms, registrations, limits, projects, projectLinks] =
    await Promise.all([
    db
      .prepare(
        `SELECT id, email, provider, label, notes, recovery_phone, recovery_email,
                tags, status, created_at, updated_at
         FROM accounts ORDER BY email ASC`,
      )
      .all(),
    db.prepare('SELECT * FROM platforms ORDER BY key ASC').all(),
    db.prepare('SELECT * FROM registrations ORDER BY created_at ASC').all(),
    db.prepare('SELECT * FROM limit_events ORDER BY created_at ASC').all(),
    db.prepare('SELECT * FROM projects ORDER BY name ASC').all(),
    db.prepare('SELECT * FROM project_links ORDER BY created_at ASC').all(),
  ]);

  return c.json({
    exportedAt: nowIso(),
    version: 1,
    accounts: accounts.results ?? [],
    platforms: platforms.results ?? [],
    registrations: registrations.results ?? [],
    limits: limits.results ?? [],
    projects: projects.results ?? [],
    projectLinks: projectLinks.results ?? [],
  });
});
