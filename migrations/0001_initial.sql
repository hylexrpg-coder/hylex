PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('master','player')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','archived')),
  whatsapp TEXT,
  whatsapp_visible INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_visible IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS scene_characters (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  race TEXT NOT NULL DEFAULT '',
  character_class TEXT NOT NULL DEFAULT '',
  backstory TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS scene_attributes (
  character_id TEXT PRIMARY KEY REFERENCES scene_characters(id) ON DELETE CASCADE,
  hp INTEGER NOT NULL DEFAULT 100,
  hp_max INTEGER NOT NULL DEFAULT 100,
  strength INTEGER NOT NULL DEFAULT 10,
  physical_resistance INTEGER NOT NULL DEFAULT 10,
  vigor INTEGER NOT NULL DEFAULT 100,
  intelligence INTEGER NOT NULL DEFAULT 10,
  perception INTEGER NOT NULL DEFAULT 10,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS survival_bars (
  character_id TEXT PRIMARY KEY REFERENCES scene_characters(id) ON DELETE CASCADE,
  hunger INTEGER NOT NULL DEFAULT 100 CHECK (hunger BETWEEN 0 AND 100),
  thirst INTEGER NOT NULL DEFAULT 100 CHECK (thirst BETWEEN 0 AND 100),
  sleep INTEGER NOT NULL DEFAULT 100 CHECK (sleep BETWEEN 0 AND 100),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS scene_wallets (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS card_wallets (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('scene','card')),
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id, mode, created_at DESC);

CREATE TABLE IF NOT EXISTS card_catalog (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  franchise TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  ficha TEXT NOT NULL DEFAULT '',
  rarity TEXT NOT NULL DEFAULT '',
  available INTEGER NOT NULL DEFAULT 1 CHECK (available IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_catalog_name ON card_catalog(name);

CREATE TABLE IF NOT EXISTS card_ownership (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id TEXT NOT NULL REFERENCES card_catalog(id) ON DELETE CASCADE,
  acquisition_note TEXT NOT NULL DEFAULT '',
  acquired_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, card_id)
);
CREATE TABLE IF NOT EXISTS active_cards (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  card_id TEXT NOT NULL REFERENCES card_catalog(id) ON DELETE RESTRICT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rules_pages (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Geral',
  content TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '1.0',
  is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0,1)),
  created_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_rules_category ON rules_pages(category);

CREATE TABLE IF NOT EXISTS card_requirements (
  id TEXT PRIMARY KEY,
  card_id TEXT NOT NULL REFERENCES card_catalog(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  requirement_type TEXT NOT NULL DEFAULT 'Geral',
  rule_page_id TEXT REFERENCES rules_pages(id) ON DELETE SET NULL,
  external_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_card_requirements_card ON card_requirements(card_id, sort_order);

CREATE TABLE IF NOT EXISTS scene_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'Recurso',
  description TEXT NOT NULL DEFAULT '',
  stackable INTEGER NOT NULL DEFAULT 1 CHECK (stackable IN (0,1))
);
CREATE TABLE IF NOT EXISTS scene_inventory (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  item_id TEXT REFERENCES scene_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Recurso',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  description TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_inventory_character ON scene_inventory(character_id);

CREATE TABLE IF NOT EXISTS scenes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','closed')),
  hours_elapsed REAL NOT NULL DEFAULT 0 CHECK (hours_elapsed >= 0),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS scene_participants (
  scene_id TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  PRIMARY KEY(scene_id, character_id)
);
CREATE TABLE IF NOT EXISTS scene_rounds (
  id TEXT PRIMARY KEY,
  scene_id TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  action_text TEXT NOT NULL,
  raw_roll INTEGER NOT NULL CHECK (raw_roll BETWEEN 1 AND 100),
  modifier INTEGER NOT NULL DEFAULT 0,
  final_roll INTEGER NOT NULL,
  outcome TEXT NOT NULL,
  narration TEXT NOT NULL DEFAULT '',
  updates_json TEXT NOT NULL DEFAULT '{}',
  confirmed INTEGER NOT NULL DEFAULT 0 CHECK (confirmed IN (0,1)),
  submitted_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scene_rounds_scene ON scene_rounds(scene_id, created_at);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  leader_user_id TEXT REFERENCES users(id),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS team_members (
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(team_id, user_id)
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  location TEXT NOT NULL DEFAULT '',
  requirements TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','ongoing','completed','cancelled')),
  team_id TEXT REFERENCES teams(id) ON DELETE SET NULL,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS event_participants (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(event_id, user_id)
);

CREATE TABLE IF NOT EXISTS arena_seasons (
  id TEXT PRIMARY KEY,
  week_start TEXT NOT NULL UNIQUE,
  week_end TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS arena_entries (
  season_id TEXT NOT NULL REFERENCES arena_seasons(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY(season_id, user_id),
  UNIQUE(season_id, position)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id),
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  action TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_target ON audit_logs(target_type, target_id, created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);


CREATE TABLE IF NOT EXISTS secret_attributes (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  attribute_key TEXT NOT NULL,
  unlocked INTEGER NOT NULL DEFAULT 0 CHECK (unlocked IN (0,1)),
  unlocked_at TEXT,
  master_notes TEXT NOT NULL DEFAULT '',
  UNIQUE(character_id, attribute_key)
);
CREATE TABLE IF NOT EXISTS secret_observations (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  attribute_key TEXT NOT NULL,
  observation TEXT NOT NULL,
  scene_id TEXT REFERENCES scenes(id) ON DELETE SET NULL,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_secret_observations_character ON secret_observations(character_id, attribute_key, created_at DESC);

-- Scene progression: recipes, crafting, bosses/creatures, missions and pets.
CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_unique_item ON scene_inventory(character_id, item_name);

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  tool_required TEXT NOT NULL DEFAULT '',
  result_item_name TEXT NOT NULL,
  result_category TEXT NOT NULL DEFAULT 'Item',
  result_quantity INTEGER NOT NULL DEFAULT 1 CHECK (result_quantity > 0),
  result_description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS recipe_ingredients (
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY(recipe_id, item_name)
);
CREATE TABLE IF NOT EXISTS unlocked_recipes (
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  unlocked_by TEXT REFERENCES users(id),
  unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
  note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(character_id, recipe_id)
);
CREATE TABLE IF NOT EXISTS crafting_history (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL REFERENCES recipes(id),
  result_item_name TEXT NOT NULL,
  result_quantity INTEGER NOT NULL,
  crafted_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS creatures (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  creature_type TEXT NOT NULL DEFAULT 'monster' CHECK (creature_type IN ('monster','boss')),
  description TEXT NOT NULL DEFAULT '',
  hp INTEGER,
  stats_json TEXT NOT NULL DEFAULT '{}',
  abilities_text TEXT NOT NULL DEFAULT '',
  resistances_text TEXT NOT NULL DEFAULT '',
  weaknesses_text TEXT NOT NULL DEFAULT '',
  drops_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'discovered' CHECK (status IN ('hidden','discovered','defeated')),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_creatures_type ON creatures(creature_type,status);

CREATE TABLE IF NOT EXISTS missions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  mission_type TEXT NOT NULL DEFAULT 'secondary',
  difficulty TEXT NOT NULL DEFAULT '',
  objectives_json TEXT NOT NULL DEFAULT '[]',
  requirements TEXT NOT NULL DEFAULT '',
  rewards_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('hidden','available','active','completed','failed','cancelled')),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS mission_participants (
  mission_id TEXT NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active',
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(mission_id,user_id)
);

CREATE TABLE IF NOT EXISTS pets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  species TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  capabilities_text TEXT NOT NULL DEFAULT '',
  restrictions_text TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS character_pets (
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  relationship TEXT NOT NULL DEFAULT 'pet',
  linked_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(character_id,pet_id)
);

CREATE TRIGGER IF NOT EXISTS prevent_negative_inventory
BEFORE UPDATE OF quantity ON scene_inventory
WHEN NEW.quantity < 0
BEGIN
  SELECT RAISE(ABORT, 'Insufficient inventory quantity');
END;
