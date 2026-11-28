import { newId } from '../lib/ids';
import { nowIso } from '../lib/time';

export interface LimitRow {
  id: string;
  account_id: string;
  platform_id: string;
  reason: string;
  started_at: string;
  resets_at: string;
  ended_at: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface LimitCreateInput {
  accountId: string;
  platformId: string;
  reason: string;
  startedAt: string;
  resetsAt: string;
  note?: string | null;
  createdBy?: string | null;
}

export interface LimitFilters {
  accountId?: string;
  platformId?: string;
  limit?: number;
}

export function mapLimit(row: LimitRow) {
  return {
    id: row.id,
    accountId: row.account_id,
    platformId: row.platform_id,
    reason: row.reason,
    startedAt: row.started_at,
    resetsAt: row.resets_at,
    endedAt: row.ended_at,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export async function listActiveLimits(
  db: D1Database,
  atIso: string = nowIso(),
): Promise<LimitRow[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM limit_events
       WHERE ended_at IS NULL AND resets_at > ?
       ORDER BY resets_at ASC`,
    )
    .bind(atIso)
    .all<LimitRow>();
  return results ?? [];
}

export async function listRecentLimits(
  db: D1Database,
  limit = 500,
): Promise<LimitRow[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 1000);
  const { results } = await db
    .prepare('SELECT * FROM limit_events ORDER BY created_at DESC LIMIT ?')
    .bind(safeLimit)
    .all<LimitRow>();
  return results ?? [];
}

export async function listLimits(
  db: D1Database,
  filters: LimitFilters = {},
): Promise<LimitRow[]> {
  const clauses: string[] = [];
  const values: unknown[] = [];

  if (filters.accountId) {
    clauses.push('account_id = ?');
    values.push(filters.accountId);
  }
  if (filters.platformId) {
    clauses.push('platform_id = ?');
    values.push(filters.platformId);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const safeLimit = Math.min(Math.max(Math.trunc(filters.limit ?? 100), 1), 500);
  values.push(safeLimit);

  const { results } = await db
    .prepare(`SELECT * FROM limit_events ${where} ORDER BY created_at DESC LIMIT ?`)
    .bind(...values)
    .all<LimitRow>();
  return results ?? [];
}

export async function listLimitsByAccount(
  db: D1Database,
  accountId: string,
  limit = 50,
): Promise<LimitRow[]> {
  return listLimits(db, { accountId, limit });
}

export async function getLimitRow(
  db: D1Database,
  id: string,
): Promise<LimitRow | null> {
  return db
    .prepare('SELECT * FROM limit_events WHERE id = ?')
    .bind(id)
    .first<LimitRow>();
}

export async function insertLimitRow(
  db: D1Database,
  input: LimitCreateInput,
): Promise<string> {
  const id = newId('lim');
  const timestamp = nowIso();

  await db
    .prepare(
      `INSERT INTO limit_events
         (id, account_id, platform_id, reason, started_at, resets_at, ended_at, note, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
    )
    .bind(
      id,
      input.accountId,
      input.platformId,
      input.reason,
      input.startedAt,
      input.resetsAt,
      input.note ?? null,
      input.createdBy ?? null,
      timestamp,
    )
    .run();

  return id;
}

export async function closeActiveLimits(
  db: D1Database,
  accountId: string,
  platformId: string,
  endedAt: string,
): Promise<void> {
  await db
    .prepare(
      `UPDATE limit_events
       SET ended_at = ?
       WHERE account_id = ? AND platform_id = ? AND ended_at IS NULL`,
    )
    .bind(endedAt, accountId, platformId)
    .run();
}

export async function endLimitRow(
  db: D1Database,
  id: string,
  endedAt: string,
): Promise<void> {
  await db
    .prepare('UPDATE limit_events SET ended_at = ? WHERE id = ? AND ended_at IS NULL')
    .bind(endedAt, id)
    .run();
}

export async function deleteLimitRow(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM limit_events WHERE id = ?').bind(id).run();
}
