import { newId } from '../lib/ids';
import { nowIso } from '../lib/time';

export interface PlatformRow {
  id: string;
  key: string;
  name: string;
  category: string;
  color: string;
  default_cooldown_minutes: number;
  weekly_cooldown_minutes: number | null;
  notes: string | null;
  is_system: number;
  active: number;
  created_at: string;
  updated_at: string;
}

export interface PlatformCreateInput {
  key: string;
  name: string;
  category: string;
  color: string;
  defaultCooldownMinutes: number;
  weeklyCooldownMinutes?: number | null;
  notes?: string | null;
}

export function mapPlatform(row: PlatformRow) {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    category: row.category,
    color: row.color,
    defaultCooldownMinutes: row.default_cooldown_minutes,
    weeklyCooldownMinutes: row.weekly_cooldown_minutes,
    notes: row.notes,
    isSystem: Boolean(row.is_system),
    active: Boolean(row.active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listPlatformRows(db: D1Database): Promise<PlatformRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM platforms ORDER BY is_system DESC, lower(name) ASC')
    .all<PlatformRow>();
  return results ?? [];
}

export async function getPlatformRow(
  db: D1Database,
  id: string,
): Promise<PlatformRow | null> {
  return db.prepare('SELECT * FROM platforms WHERE id = ?').bind(id).first<PlatformRow>();
}

export async function getPlatformByKey(
  db: D1Database,
  key: string,
): Promise<PlatformRow | null> {
  return db
    .prepare('SELECT * FROM platforms WHERE key = ?')
    .bind(key)
    .first<PlatformRow>();
}

export async function insertPlatformRow(
  db: D1Database,
  input: PlatformCreateInput,
): Promise<string> {
  const id = newId('plat');
  const timestamp = nowIso();

  await db
    .prepare(
      `INSERT INTO platforms
         (id, key, name, category, color, default_cooldown_minutes, weekly_cooldown_minutes,
          notes, is_system, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`,
    )
    .bind(
      id,
      input.key,
      input.name,
      input.category,
      input.color,
      input.defaultCooldownMinutes,
      input.weeklyCooldownMinutes ?? null,
      input.notes ?? null,
      timestamp,
      timestamp,
    )
    .run();

  return id;
}

export async function updatePlatformRow(
  db: D1Database,
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const allowed = new Set([
    'key',
    'name',
    'category',
    'color',
    'default_cooldown_minutes',
    'weekly_cooldown_minutes',
    'notes',
    'active',
  ]);

  const assignments: string[] = [];
  const values: unknown[] = [];

  for (const [column, value] of Object.entries(patch)) {
    if (!allowed.has(column)) continue;
    assignments.push(`${column} = ?`);
    values.push(value);
  }

  if (assignments.length === 0) return;

  assignments.push('updated_at = ?');
  values.push(nowIso());
  values.push(id);

  await db
    .prepare(`UPDATE platforms SET ${assignments.join(', ')} WHERE id = ?`)
    .bind(...values)
    .run();
}

export async function deletePlatformRow(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM platforms WHERE id = ?').bind(id).run();
}
