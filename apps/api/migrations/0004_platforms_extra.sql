-- 0004_platforms_extra.sql — plataformas adicionales y sus registros para las 30 cuentas
-- vscode y kiro ya existen en 0001/0003 y no se duplican.
-- Idempotente: INSERT OR IGNORE.

-- 1) Plataformas nuevas
WITH seed(id, key, name, category, color, weekly) AS (
  VALUES
    ('plat_github',      'github',      'GitHub',      'other', '#24292f', NULL),
    ('plat_figma',       'figma',       'Figma',       'other', '#f24e1e', NULL),
    ('plat_flow',        'flow',        'Flow',        'ai',    '#7c3aed', 10080),
    ('plat_ionos',       'ionos',       'IONOS',       'other', '#003d8f', NULL),
    ('plat_aws',         'aws',         'AWS',         'other', '#ff9900', NULL),
    ('plat_azure',       'azure',       'Azure',       'other', '#0078d4', NULL),
    ('plat_interserver', 'interserver', 'InterServer', 'other', '#0066cc', NULL),
    ('plat_qwen',        'qwen',        'Qwen',        'ai',    '#615ced', 10080),
    ('plat_grok',        'grok',        'Grok',        'ai',    '#111827', 10080),
    ('plat_deepseek',    'deepseek',    'DeepSeek',    'ai',    '#4d6bfe', 10080),
    ('plat_gemini_cli',  'gemini-cli',  'Gemini CLI',  'ai',    '#4285f4', 10080),
    ('plat_antigravity', 'antigravity', 'Antigravity', 'ide',   '#8b5cf6', NULL),
    ('plat_copilot',     'copilot',     'Copilot',     'ai',    '#8957e5', 10080)
)
INSERT OR IGNORE INTO platforms
  (id, key, name, category, color, default_cooldown_minutes, weekly_cooldown_minutes,
   notes, is_system, active, created_at, updated_at)
SELECT
  seed.id,
  seed.key,
  seed.name,
  seed.category,
  seed.color,
  300,
  seed.weekly,
  NULL,
  1,
  1,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM seed;

-- 2) Registro de cada cuenta en las plataformas nuevas
WITH RECURSIVE nums(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM nums WHERE n < 30
),
seed_platforms(platform_id) AS (
  VALUES
    ('plat_github'),
    ('plat_figma'),
    ('plat_flow'),
    ('plat_ionos'),
    ('plat_aws'),
    ('plat_azure'),
    ('plat_interserver'),
    ('plat_qwen'),
    ('plat_grok'),
    ('plat_deepseek'),
    ('plat_gemini_cli'),
    ('plat_antigravity'),
    ('plat_copilot')
)
INSERT OR IGNORE INTO registrations
  (id, account_id, platform_id, status, plan, notes, created_at, updated_at)
SELECT
  'reg_seed_medellinpublico' || printf('%02d', nums.n) || '_' || seed_platforms.platform_id,
  accounts.id,
  seed_platforms.platform_id,
  'registered',
  NULL,
  NULL,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM nums
CROSS JOIN seed_platforms
JOIN accounts
  ON lower(accounts.email) = 'medellinpublico' || printf('%02d', nums.n) || '@gmail.com';
