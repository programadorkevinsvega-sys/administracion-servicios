# ADR-003 — AES-GCM para secretos; clave fuera de D1

## Contexto
Se quieren guardar contrasenas de correos, pero D1 no ofrece cifrado a nivel de
columna y no queremos secretos en el repositorio ni en respuestas de listado.

## Decision
Cifrar cada contrasena con AES-GCM (clave de 32 bytes, IV aleatorio de 12 bytes).
Se almacenan `password_cipher`, `password_iv` y `password_key_version`. La clave
maestra vive en `wrangler secret` (`ENCRYPTION_KEY`) o `.dev.vars` en local.

## Consecuencias
- D1 solo contiene texto cifrado.
- Perder la clave implica perder las contrasenas: se debe respaldar aparte.
- `password_key_version` permite rotar la clave en el futuro.
