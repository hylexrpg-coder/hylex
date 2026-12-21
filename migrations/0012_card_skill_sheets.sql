-- v0.2.5: library of reusable Card skill sheets; cards can originate from one or more sheets.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS card_skill_sheets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Habilidade',
  description TEXT NOT NULL DEFAULT '',
  effects_text TEXT NOT NULL DEFAULT '',
  restrictions_text TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_skill_sheets_active_name ON card_skill_sheets(is_active,name);

CREATE TABLE IF NOT EXISTS card_catalog_skill_sheets (
  card_id TEXT NOT NULL REFERENCES card_catalog(id) ON DELETE CASCADE,
  skill_sheet_id TEXT NOT NULL REFERENCES card_skill_sheets(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(card_id,skill_sheet_id)
);
CREATE INDEX IF NOT EXISTS idx_card_catalog_skill_sheets_card ON card_catalog_skill_sheets(card_id,sort_order);
CREATE INDEX IF NOT EXISTS idx_card_catalog_skill_sheets_sheet ON card_catalog_skill_sheets(skill_sheet_id);
