import { newId } from '../lib/ids';
import { nowIso } from '../lib/time';

export interface RegistrationRow {
  id: string;
  account_id: string;
  platform_id: string;
  status: string;
  plan: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface RegistrationInput {
  status?: string;
  plan?: string | null;
  notes?: string | null;
}

export function mapRegistration(row: RegistrationRow) {
  return {
    id: row.id,
    accountId: row.account_id,
    platformId: row.platform_id,
    status: row.status,
    plan: row.plan,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listAllRegistrations(db: D1Database): Promise<RegistrationRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM registrations ORDER BY created_at ASC')
    .all<RegistrationRow>();
  return results ?? [];
}

export async function listRegistrationsByAccount(
  db: D1Database,
  accountId: string,
): Promise<RegistrationRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM registrations WHERE account_id = ? ORDER BY created_at ASC')
    .bind(accountId)
    .all<RegistrationRow>();
  return results ?? [];
}

export async function upsertRegistration(
  db: D1Database,
  accountId: string,
  platformId: string,
  input: RegistrationInput = {},
): Promise<void> {
  const timestamp = nowIso();

  await db
    .prepare(
      `INSERT INTO registrations
         (id, account_id, platform_id, status, plan, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (account_id, platform_id) DO UPDATE SET
         status = excluded.status,
         plan = excluded.plan,
         notes = excluded.notes,
         updated_at = excluded.updated_at`,
    )
    .bind(
      newId('reg'),
      accountId,
      platformId,
      input.status ?? 'registered',
      input.plan ?? null,
      input.notes ?? null,
      timestamp,
      timestamp,
    )
    .run();
}

export async function removeRegistration(
  db: D1Database,
  accountId: string,
  platformId: string,
): Promise<void> {
  await db
    .prepare('DELETE FROM registrations WHERE account_id = ? AND platform_id = ?')
    .bind(accountId, platformId)
    .run();
}

export async function replaceRegistrations(
  db: D1Database,
  accountId: string,
  platformIds: string[],
): Promise<void> {
  const desired = new Set(platformIds);
  const existing = await listRegistrationsByAccount(db, accountId);
  const existingIds = new Set(existing.map((row) => row.platform_id));

  for (const row of existing) {
    if (!desired.has(row.platform_id)) {
      await removeRegistration(db, accountId, row.platform_id);
    }
  }

  for (const platformId of desired) {
    if (!existingIds.has(platformId)) {
      await upsertRegistration(db, accountId, platformId);
    }
  }
}
