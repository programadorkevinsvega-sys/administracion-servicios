import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { parseBody } from '../lib/http';
import {
  createAccountSchema,
  setRegistrationsSchema,
  updateAccountSchema,
} from '../lib/schemas';
import {
  deleteAccountRow,
  getAccountByEmail,
  getAccountRow,
  insertAccountRow,
  listAccountRows,
  mapAccount,
  updateAccountRow,
} from '../data/accounts';
import {
  listAllRegistrations,
  listRegistrationsByAccount,
  mapRegistration,
  replaceRegistrations,
} from '../data/registrations';
import { listPlatformRows, mapPlatform } from '../data/platforms';
import { listActiveLimits, listLimitsByAccount, mapLimit } from '../data/limits';
import { composeAccountSummaries } from '../data/dashboard';
import { decryptSecret, encryptSecret } from '../lib/crypto';
import { recordAudit } from '../lib/audit';
import { rateLimit } from '../middleware/rate-limit';

export const accountsRoutes = new Hono<AppEnv>();

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

accountsRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const query = (c.req.query('q') ?? '').trim().toLowerCase();
  const provider = c.req.query('provider') ?? 'all';
  const status = c.req.query('status') ?? 'all';

  const [rows, platforms, registrations, activeLimits] = await Promise.all([
    listAccountRows(db),
    listPlatformRows(db),
    listAllRegistrations(db),
    listActiveLimits(db),
  ]);

  const filtered = rows.filter((row) => {
    if (provider !== 'all' && row.provider !== provider) return false;
    if (status !== 'all' && row.status !== status) return false;
    if (!query) return true;

    const haystack = `${row.email} ${row.label ?? ''} ${row.tags}`.toLowerCase();
    return haystack.includes(query);
  });

  return c.json({
    accounts: composeAccountSummaries(filtered, platforms, registrations, activeLimits),
    platforms: platforms.map(mapPlatform),
  });
});

accountsRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const parsed = await parseBody(c, createAccountSchema);

  if (!parsed.ok) return parsed.response;

  const data = parsed.data;
  const email = normalizeEmail(data.email);

  if (await getAccountByEmail(db, email)) {
    return c.json({ error: 'email_already_exists' }, 409);
  }

  const platforms = await listPlatformRows(db);
  const validIds = new Set(platforms.map((platform) => platform.id));
  const platformIds = data.platforms.filter((id) => validIds.has(id));

  let passwordCipher: string | null = null;
  let passwordIv: string | null = null;
  let passwordKeyVersion = 1;

  if (data.password) {
    const encrypted = await encryptSecret(data.password, c.env.ENCRYPTION_KEY);
    passwordCipher = encrypted.cipher;
    passwordIv = encrypted.iv;
    passwordKeyVersion = encrypted.keyVersion;
  }

  const id = await insertAccountRow(db, {
    email,
    provider: data.provider,
    label: data.label ?? null,
    notes: data.notes ?? null,
    recoveryPhone: data.recoveryPhone ?? null,
    recoveryEmail: data.recoveryEmail ?? null,
    passwordCipher,
    passwordIv,
    passwordKeyVersion,
    tags: data.tags,
    status: data.status,
  });

  await replaceRegistrations(db, id, platformIds);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'account.create',
    entity: 'account',
    entityId: id,
    details: { email, platforms: platformIds, hasPassword: Boolean(passwordCipher) },
  });

  const row = await getAccountRow(db, id);
  return c.json({ account: row ? mapAccount(row) : null }, 201);
});

accountsRoutes.get('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getAccountRow(db, id);

  if (!row) return c.json({ error: 'account_not_found' }, 404);

  const [registrations, platforms, activeLimits, history] = await Promise.all([
    listRegistrationsByAccount(db, id),
    listPlatformRows(db),
    listActiveLimits(db),
    listLimitsByAccount(db, id, 50),
  ]);

  const platformById = new Map(platforms.map((platform) => [platform.id, platform]));
  const activeByKey = new Map(
    activeLimits.map((limit) => [`${limit.account_id}:${limit.platform_id}`, limit]),
  );

  return c.json({
    account: mapAccount(row),
    registrations: registrations.map((registration) => {
      const platform = platformById.get(registration.platform_id);
      const active = activeByKey.get(`${id}:${registration.platform_id}`);
      const state =
        row.status !== 'active' ? 'disabled' : active ? 'cooling' : 'available';

      return {
        ...mapRegistration(registration),
        platform: platform ? mapPlatform(platform) : null,
        state,
        activeLimit: active ? mapLimit(active) : null,
      };
    }),
    activeLimits: activeLimits
      .filter((limit) => limit.account_id === id)
      .map(mapLimit),
    history: history.map(mapLimit),
  });
});

accountsRoutes.patch('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getAccountRow(db, id);

  if (!row) return c.json({ error: 'account_not_found' }, 404);

  const parsed = await parseBody(c, updateAccountSchema);
  if (!parsed.ok) return parsed.response;

  const data = parsed.data;
  const patch: Record<string, unknown> = {};

  if (data.email !== undefined) {
    const email = normalizeEmail(data.email);
    const duplicate = await getAccountByEmail(db, email);
    if (duplicate && duplicate.id !== id) {
      return c.json({ error: 'email_already_exists' }, 409);
    }
    patch.email = email;
  }

  if (data.provider !== undefined) patch.provider = data.provider;
  if (data.label !== undefined) patch.label = data.label ?? null;
  if (data.notes !== undefined) patch.notes = data.notes ?? null;
  if (data.recoveryPhone !== undefined) patch.recovery_phone = data.recoveryPhone ?? null;
  if (data.recoveryEmail !== undefined) patch.recovery_email = data.recoveryEmail ?? null;
  if (data.tags !== undefined) patch.tags = JSON.stringify(data.tags);
  if (data.status !== undefined) patch.status = data.status;

  if (data.clearPassword) {
    patch.password_cipher = null;
    patch.password_iv = null;
  } else if (data.password) {
    const encrypted = await encryptSecret(data.password, c.env.ENCRYPTION_KEY);
    patch.password_cipher = encrypted.cipher;
    patch.password_iv = encrypted.iv;
    patch.password_key_version = encrypted.keyVersion;
  }

  await updateAccountRow(db, id, patch);

  if (data.platforms !== undefined) {
    const platforms = await listPlatformRows(db);
    const validIds = new Set(platforms.map((platform) => platform.id));
    const platformIds = data.platforms.filter((platformId) => validIds.has(platformId));
    await replaceRegistrations(db, id, platformIds);
  }

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'account.update',
    entity: 'account',
    entityId: id,
    details: { fields: Object.keys(patch), platforms: data.platforms },
  });

  const updated = await getAccountRow(db, id);
  return c.json({ account: updated ? mapAccount(updated) : null });
});

accountsRoutes.delete('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getAccountRow(db, id);

  if (!row) return c.json({ error: 'account_not_found' }, 404);

  await deleteAccountRow(db, id);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'account.delete',
    entity: 'account',
    entityId: id,
    details: { email: row.email },
  });

  return c.body(null, 204);
});

accountsRoutes.put('/:id/registrations', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getAccountRow(db, id);

  if (!row) return c.json({ error: 'account_not_found' }, 404);

  const parsed = await parseBody(c, setRegistrationsSchema);
  if (!parsed.ok) return parsed.response;

  const platforms = await listPlatformRows(db);
  const validIds = new Set(platforms.map((platform) => platform.id));
  const platformIds = parsed.data.platforms.filter((platformId) => validIds.has(platformId));

  await replaceRegistrations(db, id, platformIds);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'account.registrations.update',
    entity: 'account',
    entityId: id,
    details: { platforms: platformIds },
  });

  const registrations = await listRegistrationsByAccount(db, id);
  return c.json({ registrations: registrations.map(mapRegistration) });
});

accountsRoutes.post(
  '/:id/reveal',
  rateLimit({ limit: 20, windowSeconds: 60, scope: 'reveal' }),
  async (c) => {
    const db = c.env.DB;
    const id = c.req.param('id');
    const row = await getAccountRow(db, id);

    if (!row) return c.json({ error: 'account_not_found' }, 404);
    if (!row.password_cipher || !row.password_iv) {
      return c.json({ error: 'no_password' }, 404);
    }

    const password = await decryptSecret(
      row.password_cipher,
      row.password_iv,
      c.env.ENCRYPTION_KEY,
    );

    await recordAudit(db, {
      actor: c.get('user').email,
      action: 'account.reveal_password',
      entity: 'account',
      entityId: id,
      details: { email: row.email },
    });

    return c.json({ password });
  },
);
