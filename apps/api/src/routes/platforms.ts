import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { parseBody } from '../lib/http';
import { createPlatformSchema, updatePlatformSchema } from '../lib/schemas';
import {
  deletePlatformRow,
  getPlatformByKey,
  getPlatformRow,
  insertPlatformRow,
  listPlatformRows,
  mapPlatform,
  updatePlatformRow,
} from '../data/platforms';
import { listAllRegistrations } from '../data/registrations';
import { recordAudit } from '../lib/audit';

export const platformsRoutes = new Hono<AppEnv>();

platformsRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const [platforms, registrations] = await Promise.all([
    listPlatformRows(db),
    listAllRegistrations(db),
  ]);

  const counts = new Map<string, number>();
  for (const registration of registrations) {
    counts.set(registration.platform_id, (counts.get(registration.platform_id) ?? 0) + 1);
  }

  return c.json({
    platforms: platforms.map((platform) => ({
      ...mapPlatform(platform),
      accountCount: counts.get(platform.id) ?? 0,
    })),
  });
});

platformsRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const parsed = await parseBody(c, createPlatformSchema);

  if (!parsed.ok) return parsed.response;

  const data = parsed.data;

  if (await getPlatformByKey(db, data.key)) {
    return c.json({ error: 'platform_key_exists' }, 409);
  }

  const id = await insertPlatformRow(db, {
    key: data.key,
    name: data.name,
    category: data.category,
    color: data.color,
    defaultCooldownMinutes: data.defaultCooldownMinutes,
    weeklyCooldownMinutes: data.weeklyCooldownMinutes ?? null,
    notes: data.notes ?? null,
  });

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'platform.create',
    entity: 'platform',
    entityId: id,
    details: { key: data.key, name: data.name },
  });

  const row = await getPlatformRow(db, id);
  return c.json({ platform: row ? mapPlatform(row) : null }, 201);
});

platformsRoutes.patch('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getPlatformRow(db, id);

  if (!row) return c.json({ error: 'platform_not_found' }, 404);

  const parsed = await parseBody(c, updatePlatformSchema);
  if (!parsed.ok) return parsed.response;

  const data = parsed.data;
  const patch: Record<string, unknown> = {};

  if (data.key !== undefined) {
    const existing = await getPlatformByKey(db, data.key);
    if (existing && existing.id !== id) {
      return c.json({ error: 'platform_key_exists' }, 409);
    }
    patch.key = data.key;
  }

  if (data.name !== undefined) patch.name = data.name;
  if (data.category !== undefined) patch.category = data.category;
  if (data.color !== undefined) patch.color = data.color;
  if (data.defaultCooldownMinutes !== undefined) {
    patch.default_cooldown_minutes = data.defaultCooldownMinutes;
  }
  if (data.weeklyCooldownMinutes !== undefined) {
    patch.weekly_cooldown_minutes = data.weeklyCooldownMinutes ?? null;
  }
  if (data.notes !== undefined) patch.notes = data.notes ?? null;
  if (data.active !== undefined) patch.active = data.active ? 1 : 0;

  await updatePlatformRow(db, id, patch);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'platform.update',
    entity: 'platform',
    entityId: id,
    details: { fields: Object.keys(patch) },
  });

  const updated = await getPlatformRow(db, id);
  return c.json({ platform: updated ? mapPlatform(updated) : null });
});

platformsRoutes.delete('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getPlatformRow(db, id);

  if (!row) return c.json({ error: 'platform_not_found' }, 404);
  if (row.is_system) return c.json({ error: 'system_platform_protected' }, 403);

  await deletePlatformRow(db, id);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'platform.delete',
    entity: 'platform',
    entityId: id,
    details: { key: row.key, name: row.name },
  });

  return c.body(null, 204);
});
