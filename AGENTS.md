# AGENTS.md — Reglas del proyecto

> Panel personal para administrar correos, plataformas y limites de uso.
> **Stack:** Cloudflare Worker (Hono) + D1 + Pages (React/Vite) + Cloudflare Access.

## Lectura obligatoria

1. [`ROADMAP.md`](./ROADMAP.md) — fases, alcance y criterios de aceptacion.
2. [`README.md`](./README.md) — setup local, despliegue y endpoints.
3. `docs/adr/*` — decisiones de arquitectura.

## Reglas que no se rompen

- **100% Cloudflare.** Sin VPS, sin contenedores, sin bases de datos externas.
- **No scraping** de plataformas de terceros. El tracker es manual (1 clic) con presets.
- **Secretos:** las contrasenas se cifran con AES-GCM. La clave vive solo en
  `wrangler secret` / `.dev.vars`. Nunca en D1, logs, respuestas de listado ni en el repo.
- **Auth:** todo `/api/*` exige JWT valido de Cloudflare Access (excepto `/health`).
  En local se usa `DEV_AUTH_EMAIL`.
- **Auditoria:** toda mutacion y toda revelacion de contrasena se registra en `audit_log`.
- **Fechas:** siempre ISO 8601 UTC (`toISOString()`). Nunca mezclar con `datetime('now')`.
- **Validacion:** todo body se valida con Zod antes de tocar D1.
- **Errores:** JSON consistente `{ error: string, issues?: unknown }`.
- **Sin logica de negocio en el frontend.** El frontend solo presenta y llama a la API.
- **No inventar** endpoints, tablas o bindings. Verificar en el codigo.

## Comandos

```bash
pnpm install
pnpm dev:api              # Worker en http://127.0.0.1:8787
pnpm db:migrate:local     # aplica migraciones D1 en local
pnpm db:migrate:remote    # aplica migraciones D1 en Cloudflare
pnpm typecheck
```

## Estructura

- `apps/api/src/routes/` — endpoints Hono.
- `apps/api/src/data/` — acceso a D1 (SQL preparado).
- `apps/api/src/lib/` — crypto, schemas, tiempo, auditoria.
- `apps/api/src/middleware/` — auth de Access.
- `apps/api/migrations/` — SQL versionado.
- `apps/web/` — frontend (Fase 4).

## Al terminar una tarea

1. `pnpm typecheck` en verde.
2. Probar los endpoints tocados con `curl`.
3. Actualizar `README.md` / `ROADMAP.md` si cambia el alcance.
4. Indicar que quedo pendiente o sin verificar.
