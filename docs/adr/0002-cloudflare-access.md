# ADR-002 — Cloudflare Access como unico proveedor de identidad

## Contexto
El sistema guarda correos y contrasenas. Implementar login propio agrega superficie
de ataque y mantenimiento (hashes, reset, sesiones).

## Decision
Usar Cloudflare Access (Zero Trust) para autenticar. El Worker valida el JWT
`Cf-Access-Jwt-Assertion` contra el JWKS del team domain y verifica `iss`, `aud`,
`exp` y `nbf`. En desarrollo local se permite `DEV_AUTH_EMAIL`.

## Consecuencias
- Sin contrasenas propias ni gestion de sesiones.
- La politica de acceso se administra en el dashboard de Cloudflare.
- Dependencia de Cloudflare Access para operar el panel.
