import { newId } from '../lib/ids';
import { nowIso } from '../lib/time';

export interface ProjectRow {
  id: string;
  name: string;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectLinkRow {
  id: string;
  project_id: string;
  account_id: string;
  platform_id: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectLinkInput {
  accountId: string;
  platformId: string;
  notes?: string | null;
}

export function mapProject(row: ProjectRow, links: ProjectLinkRow[]) {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    notes: row.notes,
    links: links.map((link) => ({
      id: link.id,
      accountId: link.account_id,
      platformId: link.platform_id,
      notes: link.notes,
      createdAt: link.created_at,
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listProjectRows(db: D1Database): Promise<ProjectRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM projects ORDER BY name ASC')
    .all<ProjectRow>();
  return results ?? [];
}

export async function listAllProjectLinks(db: D1Database): Promise<ProjectLinkRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM project_links ORDER BY created_at ASC')
    .all<ProjectLinkRow>();
  return results ?? [];
}

export async function listLinksByProject(
  db: D1Database,
  projectId: string,
): Promise<ProjectLinkRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM project_links WHERE project_id = ? ORDER BY created_at ASC')
    .bind(projectId)
    .all<ProjectLinkRow>();
  return results ?? [];
}

export async function getProjectRow(
  db: D1Database,
  id: string,
): Promise<ProjectRow | null> {
  return db.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first<ProjectRow>();
}

export async function insertProjectRow(
  db: D1Database,
  input: { name: string; status: string; notes?: string | null },
): Promise<string> {
  const id = newId('proj');
  const timestamp = nowIso();

  await db
    .prepare(
      `INSERT INTO projects (id, name, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, input.name, input.status, input.notes ?? null, timestamp, timestamp)
    .run();

  return id;
}

export async function updateProjectRow(
  db: D1Database,
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const allowed = new Set(['name', 'status', 'notes']);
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
    .prepare(`UPDATE projects SET ${assignments.join(', ')} WHERE id = ?`)
    .bind(...values)
    .run();
}

export async function deleteProjectRow(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
}

export async function replaceProjectLinks(
  db: D1Database,
  projectId: string,
  links: ProjectLinkInput[],
): Promise<void> {
  const timestamp = nowIso();
  await db.prepare('DELETE FROM project_links WHERE project_id = ?').bind(projectId).run();

  const statement = db.prepare(
    `INSERT INTO project_links
       (id, project_id, account_id, platform_id, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );

  for (const link of links) {
    await statement
      .bind(
        newId('plink'),
        projectId,
        link.accountId,
        link.platformId,
        link.notes ?? null,
        timestamp,
        timestamp,
      )
      .run();
  }
}
