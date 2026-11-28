-- 0003_seed_medellinpublico.sql — seed de 30 cuentas y sus 8 plataformas
-- Emails: medellinpublico01@gmail.com .. medellinpublico30@gmail.com
-- Sin contraseña, sin teléfono de recuperación, sin correo de recuperación.

-- 1) Cuentas
WITH RECURSIVE nums(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM nums WHERE n < 30
)
INSERT OR IGNORE INTO accounts
  (id, email, provider, label, notes, recovery_phone, recovery_email,
   password_cipher, password_iv, password_key_version, tags, status, created_at, updated_at)
SELECT
  'acc_seed_medellinpublico' || printf('%02d', nums.n),
  'medellinpublico' || printf('%02d', nums.n) || '@gmail.com',
  'gmail',
  'Medellin Publico ' || printf('%02d', nums.n),
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  1,
  '[]',
  'active',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM nums;

-- 2) Registro en las 8 plataformas para cada cuenta
WITH RECURSIVE nums(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM nums WHERE n < 30
),
seed_platforms(platform_id) AS (
  VALUES
    ('plat_chatgpt'),
    ('plat_claude'),
    ('plat_codex'),
    ('plat_cursor'),
    ('plat_gemini'),
    ('plat_kiro'),
    ('plat_opencode'),
    ('plat_vscode')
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
