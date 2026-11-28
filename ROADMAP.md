# ROADMAP — Administración de Cuentas y Límites de Uso

> Sistema personal para gestionar **+50 correos** (Gmail, Hotmail, etc.), saber en qué
> plataformas están registrados (Codex, ChatGPT, Claude, OpenCode, Kiro, VS Code, Cursor,
> Gemini…) y controlar los **tiempos de espera por límite de uso** sin depender de un cuaderno.
>
> **Despliegue 100% Cloudflare:** Worker (API) + Pages (frontend) + D1 + Cloudflare Access.

---

## 0. Visión y alcance

### 0.1 Problema
- Hay decenas de cuentas repartidas en varias plataformas.
- Cada plataforma impone límites (por uso, diarios/semanales) y hay que esperar para reutilizar la cuenta.
- Hoy el control se lleva en papel: no se sabe con certeza **qué cuenta está disponible**, **cuál está en espera** ni **cuándo se libera**.
- Tampoco hay un inventario claro de **qué correo está registrado en qué plataforma**.

### 0.2 Solución
Un panel web que responde en segundos:
1. **¿Qué cuenta puedo usar ahora en Codex/Claude/ChatGPT…?**
2. **¿Cuándo se libera cada cuenta que está en espera?**
3. **¿En qué plataformas está registrado cada correo?**
4. **¿Qué contraseña / notas / recuperación tiene cada cuenta?** (cifrado en reposo)

### 0.3 Restricción técnica fundamental (leer siempre)
> **No es posible detectar automáticamente** los límites de Codex, ChatGPT, Claude, Kiro, etc.
> sin sus APIs oficiales o sin automatizar el navegador (frágil y prohibido por sus ToS).
>
> Por tanto el sistema es un **tracker inteligente semiautomático**:
> - Tú registras “llegué al límite” con **un clic**.
> - El sistema calcula el reinicio usando **presets por plataforma** (ej. ventana de 5 h, semanal).
> - El panel muestra **countdowns en vivo** y **recomienda** la mejor cuenta disponible.
>
> Cualquier “automatización” futura solo se hará sobre APIs oficiales o webhooks, nunca scraping de sesión.

### 0.4 Fuera de alcance (v1)
- Automatizar el login en plataformas de terceros.
- Compartir cuentas entre usuarios (es un panel personal/familiar).
- Facturación o planes de pago.
- App móvil nativa (habrá PWA opcional en fase futura).

---

## 1. Principios de arquitectura

| Principio | Decisión |
|---|---|
| 100% Cloudflare | Worker + Pages + D1 + Access. Sin VPS, sin contenedores. |
| Un solo origen | Pages expone `/api/*` vía Pages Function que hace proxy al Worker. Evita CORS y comparte cookie de Access. |
| Auth sin contraseñas propias | **Cloudflare Access (Zero Trust)** valida identidad; el Worker valida el JWT `Cf-Access-Jwt-Assertion`. |
| Secretos cifrados | Contraseñas con **AES-GCM**; clave maestra en `wrangler secret` (`ENCRYPTION_KEY`). Nunca en D1 ni en el repo. |
| Auditoría | Toda mutación y toda **revelación de contraseña** queda en `audit_log`. |
| Móvil primero | El panel debe ser usable desde el celular (consultar límites en cualquier lugar). |
| Bilingüe | ES/EN con selector persistido en `localStorage`. |
| Simplicidad operativa | D1 + migraciones versionadas; backups por export JSON. |

### 1.1 Diagrama lógico

```
Navegador
   │  HTTPS + cookie CF_Authorization
   ▼
Cloudflare Access  ──►  Pages (React SPA)
                            │  /api/*  (Pages Function, mismo origen)
                            ▼
                     Worker API (Hono)
                       ├─ valida JWT de Access (JWKS)
                       ├─ cifra/descifra secretos (AES-GCM)
                       ├─ lógica de cooldowns
                       └─ D1 (SQLite serverless)
```

### 1.2 Estructura del repositorio

```
adminnistracion-servicios/
├── ROADMAP.md                # este documento
├── README.md                 # setup y operación
├── AGENTS.md                 # reglas para agentes/desarrolladores
├── package.json              # workspace pnpm
├── pnpm-workspace.yaml
├── .gitignore
├── .dev.vars.example
├── apps/
│   ├── api/                  # Cloudflare Worker
│   │   ├── wrangler.jsonc
│   │   ├── migrations/       # 0001_init.sql, ...
│   │   └── src/
│   │       ├── index.ts
│   │       ├── app.ts
│   │       ├── types.ts
│   │       ├── middleware/   # access.ts, errors.ts
│   │       ├── lib/          # crypto, ids, time, audit, schemas, http
│   │       ├── data/         # accounts, platforms, limits, dashboard, audit
│   │       └── routes/       # accounts, platforms, limits, dashboard, system
│   └── web/                  # Cloudflare Pages
│       ├── functions/api/[[path]].ts   # proxy /api -> Worker
│       └── src/
│           ├── components/
│           ├── pages/
│           └── lib/          # api, i18n, types, format
└── scripts/                  # utilidades (generar clave, backup, etc.)
```

---

## 2. Modelo de datos (D1)

| Tabla | Propósito | Campos clave |
|---|---|---|
| `accounts` | Correos | `id`, `email` (único), `provider`, `label`, `notes`, `recovery_phone`, `recovery_email`, `password_cipher`, `password_iv`, `password_key_version`, `tags` (JSON), `status`, timestamps |
| `platforms` | Catálogo de plataformas | `id`, `key` (único), `name`, `category`, `color`, `default_cooldown_minutes`, `weekly_cooldown_minutes`, `is_system`, `active` |
| `registrations` | Correo ↔ plataforma | `account_id`, `platform_id` (único juntos), `status`, `plan`, `notes` |
| `limit_events` | Historial de límites | `account_id`, `platform_id`, `reason`, `started_at`, `resets_at`, `ended_at`, `note`, `created_by` |
| `audit_log` | Trazabilidad | `actor`, `action`, `entity`, `entity_id`, `details`, `created_at` |

### 2.1 Regla de estado (cooldown)
Para cada par cuenta+plataforma:
- **available**: sin evento activo (`resets_at > now` y `ended_at IS NULL`).
- **cooling**: existe un evento activo → mostrar `resets_at` y countdown.
- **disabled**: la cuenta está `disabled` o `burned`.
- **unknown**: registrada pero sin historial.

### 2.2 Presets iniciales
| Plataforma | Cooldown por uso | Cooldown semanal |
|---|---:|---:|
| Codex (OpenAI) | 300 min (5 h) | 10 080 min |
| ChatGPT | 300 min | 10 080 min |
| Claude | 300 min | 10 080 min |
| OpenCode | 300 min | — |
| Kiro | 300 min | — |
| VS Code / Copilot | 300 min | — |
| Cursor | 300 min | — |
| Gemini | 300 min | — |

> Los valores son **configurables** desde la UI; los límites reales cambian por plan y región.

---

## 3. Fases del proyecto

Cada fase tiene **entregables**, **criterios de aceptación (DoD)** y **riesgos**.
No se avanza a la siguiente sin cumplir el DoD de la anterior.

---

### Fase 0 — Fundaciones y decisiones (0.5 día)

**Objetivo:** dejar el terreno listo para construir sin retrabajo.

**Entregables**
- [ ] `ROADMAP.md` (este documento).
- [ ] `AGENTS.md` con reglas del proyecto.
- [ ] `README.md` con setup local y despliegue.
- [ ] Monorepo pnpm: `apps/api`, `apps/web`.
- [ ] `.gitignore` (node_modules, dist, `.dev.vars`, `.wrangler`).
- [ ] `.dev.vars.example` con variables de desarrollo.
- [ ] ADRs mínimos:
  - ADR-001: Worker + Pages con proxy same-origin.
  - ADR-002: Cloudflare Access como único proveedor de identidad.
  - ADR-003: AES-GCM para secretos; clave fuera de D1.
  - ADR-004: tracker manual con presets (no scraping).

**DoD**
- `pnpm install` funciona.
- `pnpm typecheck` corre sin errores (aunque aún no haya lógica).
- Documentación revisable por un tercero.

**Riesgos**
- Elegir mal el modelo de auth → mitigado con Access.
- Mezclar lógica de negocio en el frontend → prohibido por convención.

---

### Fase 1 — Núcleo de datos y CRUD (1.5–2 días)

**Objetivo:** poder registrar cuentas, plataformas y sus relaciones.

**Entregables**
- [ ] Migración `0001_init.sql` con las 5 tablas, índices y seed de plataformas.
- [ ] Capa `data/` con consultas D1 (accounts, platforms, registrations).
- [ ] Endpoints:
  - `GET/POST /api/accounts`
  - `GET/PATCH/DELETE /api/accounts/:id`
  - `PUT /api/accounts/:id/registrations` (fijar plataformas)
  - `GET/POST/PATCH/DELETE /api/platforms`
- [ ] Validación con Zod y respuestas de error consistentes.
- [ ] `GET /api/health`.
- [ ] Seed idempotente de plataformas.

**DoD**
- CRUD completo probado con `curl`.
- Email duplicado devuelve `409`.
- Borrar cuenta elimina en cascada registros y límites.
- Migración aplica limpia en local y remoto.

**Riesgos**
- Datos inconsistentes por falta de constraints → FKs + UNIQUE.
- Fechas mezcladas (ISO vs SQLite) → usar siempre ISO con `Z`.

---

### Fase 2 — Motor de límites y cooldowns (2 días) ⭐ núcleo del valor

**Objetivo:** que el panel responda “¿qué cuenta uso ahora?”.

**Entregables**
- [x] `POST /api/limits` (registrar límite; duración por preset o manual).
- [x] `POST /api/limits/:id/end` (liberar antes de tiempo).
- [x] `DELETE /api/limits/:id`.
- [x] `GET /api/limits` con filtros (cuenta, plataforma, activos, historial).
- [x] `GET /api/dashboard`:
  - resumen (total, disponibles, en espera, plataformas, registros).
  - cuentas con estado por plataforma y `resetsAt`.
  - **recomendaciones**: mejor cuenta disponible por plataforma (rotación por “menos usada recientemente”).
- [x] Al registrar un límite, crear automáticamente la inscripción si no existe.
- [x] Cierre automático de eventos previos del mismo par.

**DoD**
- [x] Registrar límite de 5 h produce `resetsAt = now + 5 h`.
- [x] El estado cambia a `cooling` y luego a `available` sin intervención.
- [x] La recomendación excluye cuentas en cooldown y deshabilitadas.
- [ ] Tests unitarios del cálculo de estado y de recomendaciones.

**Riesgos**
- Zonas horarias → todo en UTC, formato en cliente.
- Límites solapados → cerrar eventos anteriores al crear uno nuevo.

---

### Fase 3 — Seguridad (1.5 días)

**Objetivo:** que sea seguro guardar correos y contraseñas.

**Entregables**
- [x] Middleware de **Cloudflare Access**:
  - valida `Cf-Access-Jwt-Assertion` contra JWKS del team domain.
  - verifica `iss`, `aud`, `exp`, `nbf`.
  - fallback a cookie `CF_Authorization`.
  - bypass controlado solo en local (`DEV_AUTH_EMAIL`).
- [x] Cifrado **AES-GCM**:
  - `POST /api/accounts` cifra contraseña en servidor.
  - `PATCH` re-cifra si cambia.
  - `POST /api/accounts/:id/reveal` descifra y **audita**.
  - `password_key_version` para rotación futura.
- [x] `audit_log` en toda mutación y revelación.
- [x] `GET /api/audit`.
- [x] Rate limiting básico en el Worker (contador D1: 120/min global, 20/min reveal).
- [x] Cabeceras de seguridad y CORS restringido por `ALLOWED_ORIGINS`.
- [x] Prohibido devolver `password_cipher` en cualquier listado.

**DoD**
- [x] Sin JWT válido → `401` en todos los `/api/*` (excepto `/health`).
- [x] Contraseña nunca aparece en logs ni en respuestas de listado.
- [x] Revelar contraseña crea entrada de auditoría.
- [x] Clave maestra solo en secret de Wrangler.

**Riesgos**
- Perder `ENCRYPTION_KEY` = perder contraseñas → documentar backup de la clave.
- JWT mal validado → usar `jose` y tests con token inválido.

---

### Fase 4 — Frontend MVP (2–3 días)

**Objetivo:** interfaz usable y rápida para el día a día.

**Entregables**
- [x] Layout responsive con navegación: Dashboard, Cuentas, Plataformas, Proyectos, Auditoría, Ajustes.
- [x] **Dashboard**:
  - tarjetas de resumen.
  - “Mejor cuenta ahora” por plataforma.
  - tabla de cuentas con chips de estado y countdown en vivo.
  - filtros: búsqueda, plataforma, proveedor, estado.
- [x] **Cuentas**:
  - listado con búsqueda/filtros.
  - alta/edición en modal (correo, proveedor, etiqueta, tags, notas, recovery).
  - selección de plataformas.
  - detalle de cuenta: revelar contraseña, historial, registrar/terminar límite, eliminar.
- [x] **Plataformas**: editar presets y crear plataformas personalizadas.
- [x] **Proyectos**: vínculos plataforma + correo, estado y campo grande de notas (md/work/txt).
- [x] **Auditoría**: tabla de eventos.
- [x] **Ajustes**: idioma, export JSON, información de seguridad.
- [x] Modal “Registrar límite” reutilizable (cuenta, plataforma, motivo, duración, nota).
- [x] Countdown que se actualiza cada segundo.
- [x] Estados vacíos, loading y errores.

**DoD**
- [x] Flujo completo: crear cuenta → inscribir en Codex → registrar límite → ver cooldown → terminar antes → ver disponible.
- [x] Funciona en móvil (≥360 px) y escritorio.
- [x] Sin recarga manual para ver el countdown.

**Riesgos**
- Sobreingeniería de UI → componentes simples y reutilizables.
- Desfase de reloj → calcular desde `resetsAt` del servidor.

---

### Fase 5 — Bilingüe, búsqueda y productividad (1–1.5 días)

**Objetivo:** que el uso diario sea cómodo con 50+ cuentas.

**Entregables**
- [ ] i18n ES/EN con contexto y persistencia.
- [ ] Búsqueda por email, etiqueta y tags.
- [ ] Ordenamientos (email, próximo reinicio, estado).
- [ ] Acciones rápidas: copiar email, copiar contraseña (con auditoría), abrir plataforma.
- [ ] Vista “Disponibles ahora” y “En espera” como pestañas.
- [ ] Export JSON completo (metadatos, sin secretos por defecto).
- [ ] Import JSON opcional (restauración).
- [ ] Paginación o virtualización si hay muchas filas.

**DoD**
- Cambiar idioma no recarga la app y persiste.
- Export/import restaura cuentas y registros.
- Con 100 cuentas la UI sigue fluida.

---

### Fase 6 — Despliegue y CI/CD (1 día)

**Objetivo:** producción estable y reproducible.

**Entregables**
- [ ] Crear D1: `wrangler d1 create cuentas-db` y fijar `database_id`.
- [ ] Migraciones: `db:migrate:local` y `db:migrate:remote`.
- [ ] Secretos del Worker: `ENCRYPTION_KEY`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`.
- [ ] Desplegar Worker (`wrangler deploy`) y Pages (`wrangler pages deploy dist`).
- [ ] Configurar **Cloudflare Access** en Pages (política por email/dominio).
- [ ] Configurar `API_ORIGIN` en Pages.
- [ ] Dominio personalizado opcional.
- [ ] GitHub Actions:
  - lint + typecheck + build.
  - migraciones en PR (dry-run).
  - deploy a producción en `main`.
- [ ] Runbook de rollback (versión anterior del Worker/Pages).

**DoD**
- URL de Pages protegida por Access.
- API solo responde con JWT válido.
- Deploy desde `main` sin pasos manuales.
- Backup export descargable.

**Riesgos**
- D1 sin backup → export programado + snapshots.
- Access mal configurado deja la app pública → probar en incógnito.

---

### Fase 7 — Hardening y observabilidad (1–2 días)

**Objetivo:** confiabilidad a largo plazo.

**Entregables**
- [ ] Tests:
  - unitarios (crypto, estado, recomendaciones, schemas).
  - integración con Miniflare / `@cloudflare/vitest-pool-workers`.
  - test de aislamiento de datos por usuario (si se comparte).
- [ ] Logs estructurados JSON con `trace_id`.
- [ ] Alertas de errores (Workers Logs / Analytics).
- [ ] Límites de tamaño y validación estricta.
- [ ] Revisión de seguridad:
  - no PII en logs.
  - no secretos en el repo.
  - CSP y cabeceras.
- [ ] Documentar rotación de `ENCRYPTION_KEY`.
- [ ] Documentar recuperación ante pérdida de datos.

**DoD**
- Cobertura de los caminos críticos.
- Errores 5xx visibles y diagnosticables.
- Checklist de seguridad firmado.

---

### Fase 8 — Futuro / Backlog (sin fecha)

Ideas priorizables después de v1:
- [ ] **PWA** instalable + notificaciones cuando una cuenta se libera.
- [ ] **Recordatorios** por email/Telegram/Discord al terminar un cooldown.
- [ ] **Etiquetas y grupos** (ej. “trabajo”, “pruebas”, “cliente X”).
- [ ] **Costos/planes** por cuenta y plataforma.
- [ ] **Integración oficial** con APIs que expongan cuotas (si alguna lo permite).
- [ ] **Historial analítico**: cuántas veces se alcanzó el límite por plataforma/semana.
- [ ] **Multi-usuario** con roles (solo si se comparte).
- [ ] **Adjuntos** (capturas de facturas/planes) en R2.
- [ ] **Importación CSV** masiva.
- [ ] **Modo offline** con cache local.

---

## 4. Criterios de aceptación globales (v1)

La v1 se considera lista cuando:
1. Puedo crear 50+ cuentas con etiquetas, notas y recovery.
2. Puedo marcar en qué plataformas está cada cuenta.
3. Registro un límite en 2 clics y veo el countdown.
4. El dashboard me dice qué cuenta usar ahora por plataforma.
5. El historial muestra cuándo se liberó cada cuenta.
6. Las contraseñas están cifradas y su revelación queda auditada.
7. Solo usuarios autorizados por Cloudflare Access pueden entrar.
8. Funciona en celular y escritorio, en ES y EN.
9. El despliegue es reproducible y tiene rollback.
10. Existe un export de respaldo.

---

## 5. Estimación

| Fase | Duración estimada | Depende de |
|---|---:|---|
| 0 — Fundaciones | 0.5 día | — |
| 1 — Datos y CRUD | 1.5–2 días | 0 |
| 2 — Límites y cooldowns | 2 días | 1 |
| 3 — Seguridad | 1.5 días | 1 |
| 4 — Frontend MVP | 2–3 días | 2, 3 |
| 5 — i18n y productividad | 1–1.5 días | 4 |
| 6 — Despliegue y CI/CD | 1 día | 4 |
| 7 — Hardening | 1–2 días | 5, 6 |
| **Total v1** | **~11–14 días** | |

> Trabajando en sesiones cortas, el **MVP usable** (fases 0–4 + despliegue básico) se puede
> tener en **5–6 días**.

---

## 6. Riesgos transversales y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Los límites reales cambian por plan/región | Medio | Presets editables + duración manual |
| Pérdida de `ENCRYPTION_KEY` | Alto | Backup de la clave en gestor de contraseñas + export |
| Acceso público por mala config de Access | Alto | Prueba en incógnito + política por email |
| D1 sin respaldo | Alto | Export JSON programado + snapshots |
| Crecimiento de datos | Bajo | Índices + paginación |
| Scraping tentador para “automatizar” | Alto | Prohibido por ToS; solo APIs oficiales |
| Complejidad excesiva | Medio | MVP primero, fases incrementales |

---

## 7. Próximo paso

Comenzar por la **Fase 0** y la **Fase 1**:
1. Crear `AGENTS.md`, `README.md`, `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `.dev.vars.example`.
2. Crear `apps/api` con `wrangler.jsonc`, `tsconfig.json` y la migración `0001_init.sql`.
3. Implementar el CRUD base y probarlo con `curl` en local.

Cuando la Fase 1 esté verde, se avanza a la Fase 2 (el corazón del sistema).
