import { newId } from '../lib/ids';
import { nowIso } from '../lib/time';

export interface AccountRow {
  id: string;
  email: string;
  provider: string;
  label: string | null;
  notes: string | null;
  recovery_phone: string | null;
  recovery_email: string | null;
  password_cipher: string | null;
  password_iv: string | null;
  password_key_version: number;
  tags: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface AccountCreateInput {
  email: string;
  provider: string;
  label?: string | null;
  notes?: string | null;
  recoveryPhone?: string | null;
  recoveryEmail?: string | null;
  passwordCipher?: string | null;
  passwordIv?: string | null;
  passwordKeyVersion?: number;
  tags: string[];
  status: string;
}

function safeParseTags(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((tag): tag is string => typeof tag === 'string')
      : [];
  } catch {
    return [];
  }
}

export function mapAccount(row: AccountRow) {
  return {
    id: row.id,
    email: row.email,
    provider: row.provider,
    label: row.label,
    notes: row.notes,
    recoveryPhone: row.recovery_phone,
    recoveryEmail: row.recovery_email,
    tags: safeParseTags(row.tags),
    status: row.status,
    hasPassword: Boolean(row.password_cipher),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listAccountRows(db: D1Database): Promise<AccountRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM accounts ORDER BY lower(email) ASC')
    .all<AccountRow>();
  return results ?? [];
}

export async function getAccountRow(db: D1Database, id: string): Promise<AccountRow | null> {
  return db.prepare('SELECT * FROM accounts WHERE id = ?').bind(id).first<AccountRow>();
}

export async function getAccountByEmail(
  db: D1Database,
  email: string,
): Promise<AccountRow | null> {
  return db
    .prepare('SELECT * FROM accounts WHERE lower(email) = lower(?)')
    .bind(email)
    .first<AccountRow>();
}

export async function insertAccountRow(
  db: D1Database,
  input: AccountCreateInput,
): Promise<string> {
  const id = newId('acc');
  const timestamp = nowIso();

  await db
    .prepare(
      `INSERT INTO accounts
         (id, email, provider, label, notes, recovery_phone, recovery_email,
          password_cipher, password_iv, password_key_version, tags, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      input.email,
      input.provider,
      input.label ?? null,
      input.notes ?? null,
      input.recoveryPhone ?? null,
      input.recoveryEmail ?? null,
      input.passwordCipher ?? null,
      input.passwordIv ?? null,
      input.passwordKeyVersion ?? 1,
      JSON.stringify(input.tags),
      input.status,
      timestamp,
      timestamp,
    )
    .run();

  return id;
}

export async function updateAccountRow(
  db: D1Database,
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const allowed = new Set([
    'email',
    'provider',
    'label',
    'notes',
    'recovery_phone',
    'recovery_email',
    'password_cipher',
    'password_iv',
    'password_key_version',
    'tags',
    'status',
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
    .prepare(`UPDATE accounts SET ${assignments.join(', ')} WHERE id = ?`)
    .bind(...values)
    .run();
}

export async function deleteAccountRow(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM accounts WHERE id = ?').bind(id).run();
}
