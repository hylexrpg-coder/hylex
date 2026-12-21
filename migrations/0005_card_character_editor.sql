ALTER TABLE card_ownership ADD COLUMN custom_name TEXT NOT NULL DEFAULT '';

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS card_character_attributes (
  id TEXT PRIMARY KEY,
  ownership_id TEXT NOT NULL REFERENCES card_ownership(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  value TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(ownership_id, name)
);
CREATE INDEX IF NOT EXISTS idx_card_character_attributes_owner
  ON card_character_attributes(ownership_id, sort_order, name);

CREATE TABLE IF NOT EXISTS card_character_abilities (
  id TEXT PRIMARY KEY,
  ownership_id TEXT NOT NULL REFERENCES card_ownership(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Habilidade',
  description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_character_abilities_owner
  ON card_character_abilities(ownership_id, created_at DESC);

CREATE TABLE IF NOT EXISTS card_character_items (
  id TEXT PRIMARY KEY,
  ownership_id TEXT NOT NULL REFERENCES card_ownership(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  description TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(ownership_id, name)
);
CREATE INDEX IF NOT EXISTS idx_card_character_items_owner
  ON card_character_items(ownership_id, name);
