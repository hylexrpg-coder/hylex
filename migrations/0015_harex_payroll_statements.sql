PRAGMA foreign_keys = ON;

-- Cargos remunerados do HAREX BANK (modo Card). A hierarquia determina a posição
-- da pessoa na lista; stack_salary permite remuneração adicional explicitamente.
CREATE TABLE IF NOT EXISTS harex_pay_roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  section_name TEXT NOT NULL DEFAULT 'Membros',
  hierarchy_order INTEGER NOT NULL DEFAULT 999,
  daily_salary INTEGER NOT NULL DEFAULT 0 CHECK(daily_salary>=0),
  stack_salary INTEGER NOT NULL DEFAULT 0 CHECK(stack_salary IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_harex_pay_roles_order ON harex_pay_roles(active,hierarchy_order,name);

CREATE TABLE IF NOT EXISTS harex_user_pay_roles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES harex_pay_roles(id) ON DELETE CASCADE,
  granted_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id,role_id)
);
CREATE INDEX IF NOT EXISTS idx_harex_user_pay_roles_user ON harex_user_pay_roles(user_id);

CREATE TABLE IF NOT EXISTS harex_salary_payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_key TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>=0),
  roles_json TEXT NOT NULL DEFAULT '[]',
  applied INTEGER NOT NULL DEFAULT 0 CHECK(applied IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id,period_key)
);
CREATE INDEX IF NOT EXISTS idx_harex_salary_period ON harex_salary_payments(period_key,user_id);

CREATE TABLE IF NOT EXISTS harex_bank_closings (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK(mode IN ('scene','card')),
  period_key TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  closed_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(mode,period_key)
);
CREATE TABLE IF NOT EXISTS harex_bank_closing_rows (
  id TEXT PRIMARY KEY,
  closing_id TEXT NOT NULL REFERENCES harex_bank_closings(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  username TEXT NOT NULL,
  section_name TEXT NOT NULL DEFAULT 'Membros',
  display_role TEXT NOT NULL DEFAULT 'Membro',
  hierarchy_order INTEGER NOT NULL DEFAULT 999,
  balance INTEGER NOT NULL DEFAULT 0,
  roles_json TEXT NOT NULL DEFAULT '[]',
  UNIQUE(closing_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_harex_closing_rows_order ON harex_bank_closing_rows(closing_id,section_name,hierarchy_order,display_name);

ALTER TABLE wallet_transactions ADD COLUMN source_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_transactions_source_key ON wallet_transactions(source_key) WHERE source_key IS NOT NULL;
