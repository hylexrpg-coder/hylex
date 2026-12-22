PRAGMA foreign_keys = ON;

-- Áreas de influência cultural independentes das fronteiras políticas.
CREATE TABLE IF NOT EXISTS world_cultural_regions (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  civilization_id TEXT REFERENCES world_civilizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  culture_name TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT '',
  religion TEXT NOT NULL DEFAULT '',
  traditions_json TEXT NOT NULL DEFAULT '[]',
  cultural_scope TEXT NOT NULL DEFAULT 'regional' CHECK(cultural_scope IN ('local','regional','transregional','diaspora')),
  polygon_json TEXT NOT NULL DEFAULT '[]',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  player_description TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_cultural_regions_map ON world_cultural_regions(map_id,visibility);
CREATE INDEX IF NOT EXISTS idx_world_cultural_regions_civilization ON world_cultural_regions(civilization_id);
CREATE INDEX IF NOT EXISTS idx_world_cultural_regions_region ON world_cultural_regions(region_id);
PRAGMA foreign_keys = ON;
