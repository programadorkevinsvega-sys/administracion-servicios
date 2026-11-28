# ADR-004 — Tracker manual con presets (sin scraping)

## Contexto
Las plataformas (Codex, ChatGPT, Claude, Kiro, etc.) no exponen APIs publicas de
cuotas para todos los planes. Automatizar el navegador viola sus terminos y es fragil.

## Decision
El registro de limites es manual (1 clic). Cada plataforma define presets de
cooldown (por uso y semanal) que el sistema usa para calcular `resets_at`. El panel
muestra countdowns y recomienda la mejor cuenta disponible.

## Consecuencias
- Depende de que el usuario registre el limite; no hay magia.
- Los presets son editables porque los limites reales cambian por plan/region.
- Se evita cualquier scraping o automatizacion no autorizada.
