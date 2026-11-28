import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { parseBody } from '../lib/http';
import { createLimitSchema } from '../lib/schemas';
import { getAccountRow } from '../data/accounts';
import { getPlatformRow } from '../data/platforms';
import { upsertRegistration } from '../data/registrations';
import {
  closeActiveLimits,
  deleteLimitRow,
  endLimitRow,
  getLimitRow,
  insertLimitRow,
  listActiveLimits,
  listLimits,
  mapLimit,
} from '../data/limits';
import { addMinutesIso, nowIso } from '../lib/time';
import { recordAudit } from '../lib/audit';

export const limitsRoutes = new Hono<AppEnv>();

limitsRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const parsed = await parseBody(c, createLimitSchema);

  if (!parsed.ok) return parsed.response;

  const data = parsed.data;
  const account = await getAccountRow(db, data.accountId);
  if (!account) return c.json({ error: 'account_not_found' }, 404);

  const platform = await getPlatformRow(db, data.platformId);
  if (!platform) return c.json({ error: 'platform_not_found' }, 404);

  const minutes =
    data.durationMinutes ??
    (data.reason === 'weekly' && platform.weekly_cooldown_minutes
      ? platform.weekly_cooldown_minutes
      : platform.default_cooldown_minutes);

  const startedAt = nowIso();
  const resetsAt = data.resetsAt ?? addMinutesIso(startedAt, minutes);
  const resetMs = Date.parse(resetsAt);

  if (!Number.isFinite(resetMs) || resetMs <= Date.parse(startedAt)) {
    return c.json({ error: 'invalid_resets_at' }, 400);
  }

  const effectiveMinutes = data.resetsAt
    ? Math.round((resetMs - Date.parse(startedAt)) / 60_000)
    : minutes;

  await closeActiveLimits(db, data.accountId, data.platformId, startedAt);

  const id = await insertLimitRow(db, {
    accountId: data.accountId,
    platformId: data.platformId,
    reason: data.reason,
    startedAt,
    resetsAt,
    note: data.note ?? null,
    createdBy: c.get('user').email,
  });

  await upsertRegistration(db, data.accountId, data.platformId);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'limit.create',
    entity: 'limit',
    entityId: id,
    details: {
      accountId: data.accountId,
      platformId: data.platformId,
      reason: data.reason,
      durationMinutes: effectiveMinutes,
      resetsAt,
    },
  });

  const row = await getLimitRow(db, id);
  return c.json({ limit: row ? mapLimit(row) : null }, 201);
});

limitsRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const accountId = c.req.query('accountId') || undefined;
  const platformId = c.req.query('platformId') || undefined;
  const active = ['1', 'true', 'yes'].includes(
    (c.req.query('active') ?? '').toLowerCase(),
  );

  const requested = Number(c.req.query('limit') ?? 100);
  const limit = Number.isFinite(requested)
    ? Math.min(Math.max(Math.trunc(requested), 1), 500)
    : 100;

  if (active) {
    const rows = await listActiveLimits(db);
    const filtered = rows.filter(
      (row) =>
        (!accountId || row.account_id === accountId) &&
        (!platformId || row.platform_id === platformId),
    );
    return c.json({ limits: filtered.map(mapLimit) });
  }

  const rows = await listLimits(db, { accountId, platformId, limit });
  return c.json({ limits: rows.map(mapLimit) });
});

limitsRoutes.post('/:id/end', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getLimitRow(db, id);

  if (!row) return c.json({ error: 'limit_not_found' }, 404);

  if (!row.ended_at) {
    const endedAt = nowIso();
    await endLimitRow(db, id, endedAt);

    await recordAudit(db, {
      actor: c.get('user').email,
      action: 'limit.end',
      entity: 'limit',
      entityId: id,
      details: {
        accountId: row.account_id,
        platformId: row.platform_id,
        endedAt,
      },
    });
  }

  const updated = await getLimitRow(db, id);
  return c.json({ limit: updated ? mapLimit(updated) : null });
});

limitsRoutes.delete('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getLimitRow(db, id);

  if (!row) return c.json({ error: 'limit_not_found' }, 404);

  await deleteLimitRow(db, id);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'limit.delete',
    entity: 'limit',
    entityId: id,
    details: {
      accountId: row.account_id,
      platformId: row.platform_id,
      resetsAt: row.resets_at,
    },
  });

  return c.body(null, 204);
});
