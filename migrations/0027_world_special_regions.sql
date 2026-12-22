PRAGMA foreign_keys = ON;

-- Regiões especiais: anomalias, zonas mágicas, territórios divinos/demoníacos e leis locais.
CREATE TABLE IF NOT EXISTS world_special_regions (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  special_type TEXT NOT NULL DEFAULT 'anomaly' CHECK(special_type IN ('anomaly','cursed','divine','demonic','spatial_distortion','dimensional_overlap','forbidden','temporal','sacred','corrupted','physical_law','other')),
  effect_scope TEXT NOT NULL DEFAULT 'regional' CHECK(effect_scope IN ('local','regional','continental','global')),
  intensity INTEGER NOT NULL DEFAULT 50 CHECK(intensity BETWEEN 0 AND 100),
  danger_level INTEGER NOT NULL DEFAULT 1 CHECK(danger_level BETWEEN 0 AND 10),
  polygon_json TEXT NOT NULL DEFAULT '[]',
  rules_json TEXT NOT NULL DEFAULT '{}',
  effects_json TEXT NOT NULL DEFAULT '{}',
  entry_conditions TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  player_description TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_special_regions_map ON world_special_regions(map_id,visibility,special_type);
CREATE INDEX IF NOT EXISTS idx_world_special_regions_region ON world_special_regions(region_id);
PRAGMA foreign_keys = ON;
