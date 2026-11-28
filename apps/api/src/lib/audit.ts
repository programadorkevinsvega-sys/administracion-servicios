import { newId } from './ids';
import { nowIso } from './time';

export interface AuditInput {
  actor: string;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: unknown;
}

export async function recordAudit(db: D1Database, input: AuditInput): Promise<void> {
  await db
    .prepare(
      `INSERT INTO audit_log (id, actor, action, entity, entity_id, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      newId('aud'),
      input.actor,
      input.action,
      input.entity,
      input.entityId ?? null,
      input.details === undefined ? null : JSON.stringify(input.details),
      nowIso(),
    )
    .run();
}
