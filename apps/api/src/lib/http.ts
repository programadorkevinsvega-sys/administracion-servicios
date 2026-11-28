import type { Context } from 'hono';
import type { ZodTypeAny, z } from 'zod';

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: Response };

export async function parseBody<S extends ZodTypeAny>(
  c: Context,
  schema: S,
): Promise<ParseResult<z.infer<S>>> {
  let raw: unknown;

  try {
    raw = await c.req.json();
  } catch {
    return { ok: false, response: c.json({ error: 'invalid_json' }, 400) };
  }

  const result = schema.safeParse(raw);

  if (!result.success) {
    return {
      ok: false,
      response: c.json({ error: 'validation_error', issues: result.error.flatten() }, 400),
    };
  }

  return { ok: true, data: result.data };
}
