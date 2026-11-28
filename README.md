# Administracion de Servicios

Panel personal para administrar **+50 correos** (Gmail, Hotmail, etc.), saber en que
plataformas estan registrados (Codex, ChatGPT, Claude, OpenCode, Kiro, VS Code, Cursor,
Gemini…) y controlar los **tiempos de espera por limite de uso**.

**100% Cloudflare:** Worker (Hono) + D1 + Pages (React/Vite) + Cloudflare Access.

> No se automatiza el login ni el scraping de plataformas. El tracker es manual:
> registras "llegue al limite" y el sistema calcula el reinicio con presets.

---

## Requisitos

- Node.js 20+ (probado con Node 26)
- pnpm 9+
- Cuenta de Cloudflare (para desplegar)
- `wrangler` se instala como dependencia del workspace

---

## Setup local

```bash
# 1. Dependencias
pnpm install

# 2. Variables de desarrollo
cp apps/api/.dev.vars.example apps/api/.dev.vars

# 3. Genera la clave de cifrado (AES-GCM, 32 bytes)
openssl rand -base64 32
# Copia el resultado en ENCRYPTION_KEY dentro de apps/api/.dev.vars
# y ajusta DEV_AUTH_EMAIL con tu correo.

# 4. Aplica migraciones en D1 local
pnpm db:migrate:local

# 5. Levanta el Worker
pnpm dev:api
# http://127.0.0.1:8787/health
```

El Worker en local usa `DEV_AUTH_EMAIL` y omite Cloudflare Access.

### Frontend local

```bash
pnpm dev:web
# http://127.0.0.1:5173
```

Vite hace proxy de `/api/*` a `http://127.0.0.1:8787`, así que el frontend habla con
el Worker local sin CORS. Levanta el Worker (`pnpm dev:api`) en otra terminal.

---

## Endpoints

Todos bajo `/api` exigen JWT de Cloudflare Access (o `DEV_AUTH_EMAIL` en local).

| Metodo | Ruta | Descripcion |
|---|---|---|
| GET | `/health` | Salud del Worker (publico) |
| GET | `/api/me` | Usuario autenticado |
| GET | `/api/accounts` | Lista cuentas (`?q=&provider=&status=`) |
| POST | `/api/accounts` | Crea cuenta |
| GET | `/api/accounts/:id` | Detalle + plataformas |
| PATCH | `/api/accounts/:id` | Actualiza cuenta |
| DELETE | `/api/accounts/:id` | Elimina cuenta |
| PUT | `/api/accounts/:id/registrations` | Reemplaza plataformas |
| POST | `/api/accounts/:id/reveal` | Descifra contrasena (auditado) |
| GET | `/api/platforms` | Lista plataformas |
| POST | `/api/platforms` | Crea plataforma |
| PATCH | `/api/platforms/:id` | Actualiza plataforma |
| DELETE | `/api/platforms/:id` | Elimina plataforma (no del sistema) |
| GET | `/api/projects` | Lista proyectos (vinculos y notas) |
| POST | `/api/projects` | Crea proyecto |
| PATCH | `/api/projects/:id` | Actualiza proyecto y vinculos |
| DELETE | `/api/projects/:id` | Elimina proyecto |
| POST | `/api/limits` | Registra un limite (preset o duracion manual) |
| GET | `/api/limits` | Historial (`?accountId=&platformId=&active=1`) |
| POST | `/api/limits/:id/end` | Libera la cuenta antes de tiempo |
| DELETE | `/api/limits/:id` | Borra un evento de limite |
| GET | `/api/dashboard` | Resumen, cuentas y recomendaciones |
| GET | `/api/audit` | Ultimos eventos de auditoria |
| GET | `/api/export` | Respaldo JSON (sin secretos) |

### Ejemplos con curl

```bash
BASE=http://127.0.0.1:8787

curl -s $BASE/health

curl -s $BASE/api/platforms

curl -s -X POST $BASE/api/accounts \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "cuenta1@gmail.com",
    "provider": "gmail",
    "label": "Cuenta principal",
    "tags": ["trabajo"],
    "recoveryPhone": "+57...",
    "password": "secreto-de-prueba",
    "platforms": ["plat_codex", "plat_claude"]
  }'

curl -s "$BASE/api/accounts?q=gmail"

# Registrar limite con el preset de la plataforma (Codex = 300 min)
curl -s -X POST $BASE/api/limits \
  -H 'Content-Type: application/json' \
  -d '{"accountId":"acc_...","platformId":"plat_codex"}'

# Limite semanal (Claude = 10080 min)
curl -s -X POST $BASE/api/limits \
  -H 'Content-Type: application/json' \
  -d '{"accountId":"acc_...","platformId":"plat_claude","reason":"weekly"}'

# Duracion manual en minutos
curl -s -X POST $BASE/api/limits \
  -H 'Content-Type: application/json' \
  -d '{"accountId":"acc_...","platformId":"plat_chatgpt","durationMinutes":10}'

# Liberar antes de tiempo
curl -s -X POST $BASE/api/limits/lim_.../end

# Dashboard con recomendaciones de mejor cuenta
curl -s $BASE/api/dashboard
```

---

## Modelo de datos

| Tabla | Proposito |
|---|---|
| `accounts` | Correos, notas, recovery y contrasena cifrada |
| `platforms` | Catalogo + presets de cooldown |
| `registrations` | Correo ↔ plataforma |
| `limit_events` | Historial de limites y reinicios |
| `audit_log` | Trazabilidad de mutaciones y revelaciones |
| `rate_limits` | Contadores de rate limiting por identidad y ventana |

Las contrasenas se guardan cifradas con AES-GCM (`password_cipher` + `password_iv`).
La clave **nunca** esta en D1: vive en `ENCRYPTION_KEY` (secret de Wrangler / `.dev.vars`).

---

## Despliegue

```bash
# 1. Crear la base de datos D1
cd apps/api
wrangler d1 create cuentas-db
# Copia el database_id en wrangler.jsonc

# 2. Migraciones remotas
pnpm db:migrate:remote

# 3. Secretos del Worker
wrangler secret put ENCRYPTION_KEY
# Pega la misma clave base64 de 32 bytes

# 4. Variables de Access (en wrangler.jsonc o dashboard)
#    ACCESS_TEAM_DOMAIN = tu-equipo.cloudflareaccess.com
#    ACCESS_AUD         = <Application Audience Tag>
#    ALLOWED_ORIGINS    = https://tu-panel.pages.dev

# 5. Desplegar el Worker
pnpm deploy:api
```

### Frontend (Pages)

El frontend se despliega en Pages con una Pages Function que hace proxy de `/api/*`
al Worker, manteniendo el mismo origen y la cookie de Access.

```bash
# 1. Build del SPA
pnpm build

# 2. Variable de entorno del proyecto Pages (Settings → Environment variables)
#    API_ORIGIN = https://cuentas-api.<tu-subdominio>.workers.dev

# 3. Desplegar
pnpm deploy:web
```

Protege el dominio de Pages con la misma aplicación de Access descrita abajo.

### Cloudflare Access

1. Zero Trust → Access → Applications → Add application (Self-hosted).
2. Protege el dominio de Pages (y opcionalmente el del Worker).
3. Politica: permitir solo tu correo (o tu dominio).
4. Copia el **Application Audience (AUD) Tag** a `ACCESS_AUD`.
5. Copia el team domain (ej. `mi-equipo.cloudflareaccess.com`) a `ACCESS_TEAM_DOMAIN`.

---

## Seguridad

- Access valida `Cf-Access-Jwt-Assertion` (firma, `iss`, `aud`, `exp`).
- AES-GCM para contrasenas; la clave no se registra en logs.
- Toda mutacion y revelacion queda en `audit_log`.
- Los listados nunca devuelven el cipher ni el IV.
- **Rate limiting** por identidad en D1: 120 req/min global y 20/min para
  `POST /api/accounts/:id/reveal`. Al exceder responde `429` con `Retry-After`,
  `X-RateLimit-Limit`, `X-RateLimit-Remaining` y `X-RateLimit-Reset`.
- **Cabeceras de seguridad:** CSP, HSTS, `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` y
  `Cache-Control: no-store`.
- **CORS estricto:** solo se emiten cabeceras para origenes en `ALLOWED_ORIGINS`.
  Vacio = sin CORS (el frontend usa el proxy same-origin de Pages).
- **Cron** cada 10 minutos limpia contadores viejos de `rate_limits`.
- **Backup de `ENCRYPTION_KEY`**: si se pierde, las contrasenas no se pueden descifrar.

---

## Estado actual

- [x] Fase 0 — Fundaciones, docs y ADRs.
- [x] Fase 1 — Migracion D1, CRUD de cuentas/plataformas, auth base, auditoria.
- [x] Fase 2 — Motor de limites, cooldowns y dashboard con recomendaciones.
- [x] Fase 3 — Hardening: rate limiting, cabeceras, CORS estricto y pruebas de auth.
- [x] Fase 4 — Frontend MVP: dashboard, cuentas, plataformas, proyectos, auditoría y ajustes.
- [ ] Fase 5 — Bilingue y productividad.
- [ ] Fase 6 — Despliegue y CI/CD.
- [ ] Fase 7 — Tests y observabilidad.

Ver [`ROADMAP.md`](./ROADMAP.md) para el detalle de cada fase.
