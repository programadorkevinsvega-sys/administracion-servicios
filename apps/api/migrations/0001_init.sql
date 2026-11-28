-- 0001_init.sql — esquema base del panel de cuentas y limites
-- Fechas: siempre ISO 8601 UTC (strftime con %f produce milisegundos y Z).

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'other',
  label TEXT,
  notes TEXT,
  recovery_phone TEXT,
  recovery_email TEXT,
  password_cipher TEXT,
  password_iv TEXT,
  password_key_version INTEGER NOT NULL DEFAULT 1,
  tags TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_email_lower
  ON accounts (lower(email));
CREATE INDEX IF NOT EXISTS idx_accounts_provider ON accounts (provider);
CREATE INDEX IF NOT EXISTS idx_accounts_status ON accounts (status);

CREATE TABLE IF NOT EXISTS platforms (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'ai',
  color TEXT NOT NULL DEFAULT '#6366f1',
  default_cooldown_minutes INTEGER NOT NULL DEFAULT 300,
  weekly_cooldown_minutes INTEGER,
  notes TEXT,
  is_system INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_platforms_active ON platforms (active);

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  platform_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'registered',
  plan TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (account_id, platform_id),
  FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE CASCADE,
  FOREIGN KEY (platform_id) REFERENCES platforms (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_registrations_account ON registrations (account_id);
CREATE INDEX IF NOT EXISTS idx_registrations_platform ON registrations (platform_id);

CREATE TABLE IF NOT EXISTS limit_events (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  platform_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'usage',
  started_at TEXT NOT NULL,
  resets_at TEXT NOT NULL,
  ended_at TEXT,
  note TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE CASCADE,
  FOREIGN KEY (platform_id) REFERENCES platforms (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_limits_account_platform
  ON limit_events (account_id, platform_id, resets_at);
CREATE INDEX IF NOT EXISTS idx_limits_resets ON limit_events (resets_at);
CREATE INDEX IF NOT EXISTS idx_limits_created ON limit_events (created_at);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  details TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log (created_at);

-- Catalogo inicial de plataformas (idempotente)
INSERT OR IGNORE INTO platforms
  (id, key, name, category, color, default_cooldown_minutes, weekly_cooldown_minutes, notes, is_system, active, created_at, updated_at)
VALUES
  ('plat_codex',    'codex',    'Codex (OpenAI)',    'ai',  '#10b981', 300, 10080, NULL, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('plat_chatgpt',  'chatgpt',  'ChatGPT',           'ai',  '#10a37f', 300, 10080, NULL, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('plat_claude',   'claude',   'Claude',            'ai',  '#d97757', 300, 10080, NULL, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('plat_opencode', 'opencode', 'OpenCode',          'ai',  '#6366f1', 300, NULL,  NULL, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('plat_kiro',     'kiro',     'Kiro',              'ide', '#8b5cf6', 300, NULL,  NULL, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('plat_vscode',   'vscode',   'VS Code / Copilot', 'ide', '#3b82f6', 300, NULL,  NULL, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('plat_cursor',   'cursor',   'Cursor',            'ide', '#111827', 300, NULL,  NULL, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('plat_gemini',   'gemini',   'Gemini',            'ai',  '#4285f4', 300, NULL,  NULL, 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now'));
