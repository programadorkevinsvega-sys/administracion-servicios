import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { parseBody } from '../lib/http';
import { createProjectSchema, updateProjectSchema } from '../lib/schemas';
import { getAccountRow } from '../data/accounts';
import { getPlatformRow } from '../data/platforms';
import {
  deleteProjectRow,
  getProjectRow,
  insertProjectRow,
  listAllProjectLinks,
  listLinksByProject,
  listProjectRows,
  mapProject,
  replaceProjectLinks,
  updateProjectRow,
} from '../data/projects';
import { recordAudit } from '../lib/audit';

export const projectsRoutes = new Hono<AppEnv>();

async function linksAreValid(
  db: D1Database,
  links: { accountId: string; platformId: string }[],
): Promise<boolean> {
  for (const link of links) {
    const [account, platform] = await Promise.all([
      getAccountRow(db, link.accountId),
      getPlatformRow(db, link.platformId),
    ]);
    if (!account || !platform) return false;
  }
  return true;
}

projectsRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const [projects, links] = await Promise.all([
    listProjectRows(db),
    listAllProjectLinks(db),
  ]);

  const byProject = new Map<string, typeof links>();
  for (const link of links) {
    const list = byProject.get(link.project_id) ?? [];
    list.push(link);
    byProject.set(link.project_id, list);
  }

  return c.json({
    projects: projects.map((row) => mapProject(row, byProject.get(row.id) ?? [])),
  });
});

projectsRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const parsed = await parseBody(c, createProjectSchema);

  if (!parsed.ok) return parsed.response;

  const data = parsed.data;

  if (!(await linksAreValid(db, data.links))) {
    return c.json({ error: 'invalid_link' }, 400);
  }

  const id = await insertProjectRow(db, {
    name: data.name,
    status: data.status,
    notes: data.notes ?? null,
  });
  await replaceProjectLinks(db, id, data.links);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'project.create',
    entity: 'project',
    entityId: id,
    details: { name: data.name, status: data.status, links: data.links.length },
  });

  const row = await getProjectRow(db, id);
  const links = row ? await listLinksByProject(db, id) : [];
  return c.json({ project: row ? mapProject(row, links) : null }, 201);
});

projectsRoutes.patch('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getProjectRow(db, id);

  if (!row) return c.json({ error: 'project_not_found' }, 404);

  const parsed = await parseBody(c, updateProjectSchema);
  if (!parsed.ok) return parsed.response;

  const data = parsed.data;

  if (data.links && !(await linksAreValid(db, data.links))) {
    return c.json({ error: 'invalid_link' }, 400);
  }

  const patch: Record<string, unknown> = {};
  if (data.name !== undefined) patch.name = data.name;
  if (data.status !== undefined) patch.status = data.status;
  if (data.notes !== undefined) patch.notes = data.notes ?? null;

  await updateProjectRow(db, id, patch);
  if (data.links) await replaceProjectLinks(db, id, data.links);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'project.update',
    entity: 'project',
    entityId: id,
    details: { fields: Object.keys(patch), links: data.links?.length },
  });

  const updated = await getProjectRow(db, id);
  const links = updated ? await listLinksByProject(db, id) : [];
  return c.json({ project: updated ? mapProject(updated, links) : null });
});

projectsRoutes.delete('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const row = await getProjectRow(db, id);

  if (!row) return c.json({ error: 'project_not_found' }, 404);

  await deleteProjectRow(db, id);

  await recordAudit(db, {
    actor: c.get('user').email,
    action: 'project.delete',
    entity: 'project',
    entityId: id,
    details: { name: row.name },
  });

  return c.body(null, 204);
});
