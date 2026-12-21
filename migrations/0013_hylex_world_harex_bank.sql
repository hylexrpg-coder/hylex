PRAGMA foreign_keys = ON;

-- Hylex World: mapas hierárquicos, regiões e pontos de interesse.
CREATE TABLE IF NOT EXISTS world_maps (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES world_maps(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  level TEXT NOT NULL CHECK(level IN ('world','continent','kingdom','region','city','district','establishment')),
  style TEXT NOT NULL DEFAULT 'illustrated' CHECK(style IN ('illustrated','vector')),
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  region_data_json TEXT NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_maps_parent ON world_maps(parent_id,level,sort_order);
CREATE TABLE IF NOT EXISTS world_map_regions (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  polygon_json TEXT NOT NULL DEFAULT '[]',
  color TEXT NOT NULL DEFAULT '#6d3b68',
  wealth INTEGER NOT NULL DEFAULT 0,
  security INTEGER NOT NULL DEFAULT 50,
  development INTEGER NOT NULL DEFAULT 0,
  commerce INTEGER NOT NULL DEFAULT 0,
  cost_of_living INTEGER NOT NULL DEFAULT 0,
  crime INTEGER NOT NULL DEFAULT 0,
  resources_text TEXT NOT NULL DEFAULT '',
  government TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_regions_map ON world_map_regions(map_id);
CREATE TABLE IF NOT EXISTS world_map_markers (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'poi',
  x REAL NOT NULL DEFAULT 0.5,
  y REAL NOT NULL DEFAULT 0.5,
  description TEXT NOT NULL DEFAULT '',
  linked_character_id TEXT REFERENCES scene_characters(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_markers_map ON world_map_markers(map_id);

-- HAREX BANK: bancos regionais, critérios configuráveis e histórico de crédito.
CREATE TABLE IF NOT EXISTS harex_banks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  annual_interest REAL NOT NULL DEFAULT 12 CHECK(annual_interest>=0),
  monthly_fee INTEGER NOT NULL DEFAULT 0 CHECK(monthly_fee>=0),
  service_fee INTEGER NOT NULL DEFAULT 0 CHECK(service_fee>=0),
  reputation INTEGER NOT NULL DEFAULT 50 CHECK(reputation BETWEEN 0 AND 100),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS harex_bank_memberships (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK(mode IN ('scene','card')),
  bank_id TEXT NOT NULL REFERENCES harex_banks(id) ON DELETE RESTRICT,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(user_id,mode)
);
CREATE TABLE IF NOT EXISTS harex_credit_criteria (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  weight INTEGER NOT NULL DEFAULT 1,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS harex_credit_profiles (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK(mode IN ('scene','card')),
  manual_adjustment INTEGER NOT NULL DEFAULT 0,
  manual_limit INTEGER,
  approved INTEGER NOT NULL DEFAULT 0 CHECK(approved IN (0,1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(user_id,mode)
);
CREATE TABLE IF NOT EXISTS harex_credit_factors (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK(mode IN ('scene','card')),
  criterion_id TEXT NOT NULL REFERENCES harex_credit_criteria(id) ON DELETE CASCADE,
  points INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id,mode,criterion_id)
);
CREATE TABLE IF NOT EXISTS harex_loans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK(mode IN ('scene','card')),
  bank_id TEXT NOT NULL REFERENCES harex_banks(id) ON DELETE RESTRICT,
  principal INTEGER NOT NULL CHECK(principal>0),
  outstanding INTEGER NOT NULL CHECK(outstanding>=0),
  annual_interest REAL NOT NULL DEFAULT 0,
  installments INTEGER NOT NULL DEFAULT 1 CHECK(installments BETWEEN 1 AND 120),
  installment_amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','paid','rejected','defaulted')),
  due_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS harex_loan_installments (
  id TEXT PRIMARY KEY,
  loan_id TEXT NOT NULL REFERENCES harex_loans(id) ON DELETE CASCADE,
  installment_number INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>0),
  paid_amount INTEGER NOT NULL DEFAULT 0 CHECK(paid_amount>=0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','late')),
  paid_at TEXT,
  UNIQUE(loan_id,installment_number)
);
CREATE INDEX IF NOT EXISTS idx_harex_installments_loan ON harex_loan_installments(loan_id,installment_number);

CREATE TABLE IF NOT EXISTS harex_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK(mode IN ('scene','card')),
  loan_id TEXT REFERENCES harex_loans(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_harex_ledger_user ON harex_ledger(user_id,mode,created_at DESC);

INSERT OR IGNORE INTO harex_banks(id,name,region,description,annual_interest,monthly_fee,service_fee,reputation,active) VALUES ('harex-central-bank','HAREX BANK','Central','Instituição central do sistema financeiro do Hylex Verse.',12,0,0,90,1);

INSERT OR IGNORE INTO harex_credit_criteria(id,name,description,weight) VALUES
 ('fame','Fama','Reputação e reconhecimento no mundo.',1),
 ('wealth','Patrimônio','Riqueza própria, sem contar valores emprestados.',1),
 ('history','Histórico','Conduta e histórico de compromissos.',1),
 ('social','Status social','Posição social definida pelo Mestre.',1),
 ('race','Raça','Modificador social definido exclusivamente pelo Mestre.',1),
 ('activity','Movimentação','Atividade econômica e pagamentos registrados.',1);
