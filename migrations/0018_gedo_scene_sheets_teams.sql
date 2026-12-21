PRAGMA foreign_keys = ON;

-- Produção de fichas no modo Cena, separada do catálogo de Cards.
CREATE TABLE IF NOT EXISTS scene_skill_sheets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  rank TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  attributes_json TEXT NOT NULL DEFAULT '[]',
  observations_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  price INTEGER NOT NULL DEFAULT 0 CHECK(price>=0),
  image_url TEXT NOT NULL DEFAULT '',
  is_published INTEGER NOT NULL DEFAULT 1 CHECK(is_published IN (0,1)),
  created_by TEXT REFERENCES users(id),
  updated_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scene_skill_sheets_name ON scene_skill_sheets(name);
CREATE TABLE IF NOT EXISTS scene_skill_sheet_characters (
  sheet_id TEXT NOT NULL REFERENCES scene_skill_sheets(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  PRIMARY KEY(sheet_id,character_id)
);
CREATE TABLE IF NOT EXISTS scene_skill_sheet_history (
  id TEXT PRIMARY KEY,
  sheet_id TEXT NOT NULL REFERENCES scene_skill_sheets(id) ON DELETE CASCADE,
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  snapshot_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Pedidos de criação de ficha Card, concessão de acesso diário e fila do Gedo.
ALTER TABLE card_skill_sheets ADD COLUMN price INTEGER NOT NULL DEFAULT 0 CHECK(price>=0);

CREATE TABLE IF NOT EXISTS card_skill_sheet_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_name TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  reference_url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ready','rejected')),
  skill_sheet_id TEXT REFERENCES card_skill_sheets(id) ON DELETE SET NULL,
  handled_by TEXT REFERENCES users(id),
  handled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_sheet_requests_status ON card_skill_sheet_requests(status,created_at);
CREATE INDEX IF NOT EXISTS idx_card_sheet_requests_user ON card_skill_sheet_requests(user_id,created_at);
CREATE TABLE IF NOT EXISTS card_skill_sheet_access_requests (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES card_skill_sheet_requests(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_sheet_id TEXT NOT NULL REFERENCES card_skill_sheets(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','granted','denied')),
  handled_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_sheet_access_requests_status ON card_skill_sheet_access_requests(status,created_at);
CREATE TABLE IF NOT EXISTS card_skill_sheet_access (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES card_skill_sheet_requests(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_sheet_id TEXT NOT NULL REFERENCES card_skill_sheets(id) ON DELETE CASCADE,
  granted_by TEXT REFERENCES users(id),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_sheet_access_user ON card_skill_sheet_access(user_id,expires_at);
CREATE TABLE IF NOT EXISTS card_gedo_orders (
  id TEXT PRIMARY KEY,
  buyer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_sheet_id TEXT NOT NULL REFERENCES card_skill_sheets(id) ON DELETE RESTRICT,
  request_id TEXT NOT NULL REFERENCES card_skill_sheet_requests(id) ON DELETE RESTRICT UNIQUE,
  character_name TEXT NOT NULL,
  custom_card_name TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK(price>=0),
  gedo_reward INTEGER NOT NULL DEFAULT 0 CHECK(gedo_reward>=0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','delivered','cancelled')),
  gedo_user_id TEXT REFERENCES users(id),
  card_id TEXT REFERENCES card_catalog(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  accepted_at TEXT,
  delivered_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_gedo_orders_status ON card_gedo_orders(status,created_at);
CREATE INDEX IF NOT EXISTS idx_gedo_orders_buyer ON card_gedo_orders(buyer_user_id,created_at);
CREATE TABLE IF NOT EXISTS hv_task_rewards (
  task_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0),
  mode TEXT NOT NULL CHECK(mode IN ('scene','card')),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  updated_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO hv_task_rewards(task_key,label,amount,mode) VALUES
 ('gedo_card_delivery','Entrega de Card pelo Gedo',0,'card'),
 ('ficheiro_card_sheet','Publicação de ficha Card pelo Ficheiro',0,'card'),
 ('ficheiro_scene_sheet','Publicação de ficha de Cena pelo Ficheiro',0,'scene');

-- Organização dos times separada por modalidade e com líder/vice-líder.
ALTER TABLE teams ADD COLUMN mode TEXT NOT NULL DEFAULT 'card';
ALTER TABLE teams ADD COLUMN organization_key TEXT NOT NULL DEFAULT 'card';
ALTER TABLE teams ADD COLUMN vice_leader_user_id TEXT REFERENCES users(id);
CREATE INDEX IF NOT EXISTS idx_teams_mode_org ON teams(mode,organization_key,name);

-- Permissões funcionais e de liderança são explícitas; não concedem acesso de Mestre.
INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope)
SELECT 'perm-ficheiro-scene-'||id,id,'scene_sheets','manage','scene' FROM hv_roles WHERE lower(name)='ficheiro';
INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope)
SELECT 'perm-ficheiro-card-requests-'||id,id,'card_ficheiro','manage','card' FROM hv_roles WHERE lower(name)='ficheiro';
INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope)
SELECT 'perm-gedo-orders-'||id,id,'gedo_orders','deliver','card' FROM hv_roles WHERE lower(name)='gedo';
INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope)
SELECT 'perm-leader-teams-'||id,id,'teams','manage','both' FROM hv_roles WHERE lower(name) IN ('líder','vice-líder','lider','vice-lider');
