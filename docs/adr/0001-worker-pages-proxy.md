# ADR-001 — Worker + Pages con proxy same-origin

## Contexto
Necesitamos un frontend (Pages) y una API (Worker) 100% Cloudflare, sin CORS ni
problemas de cookies entre subdominios.

## Decision
El frontend se sirve desde Cloudflare Pages y expone `/api/*` mediante una Pages
Function (`functions/api/[[path]].ts`) que hace proxy al Worker. El Worker sigue
siendo la unica fuente de verdad y valida el JWT de Cloudflare Access.

## Consecuencias
- Mismo origen para el navegador: sin CORS, la cookie `CF_Authorization` aplica.
- La Pages Function reenvia `Cf-Access-Jwt-Assertion` al Worker.
- El Worker puede ser publico en la red pero exige JWT valido.
