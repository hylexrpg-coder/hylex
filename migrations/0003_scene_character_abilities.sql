CREATE TABLE IF NOT EXISTS scene_character_abilities (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Habilidade',
  description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scene_character_abilities_character
  ON scene_character_abilities(character_id, created_at DESC);
