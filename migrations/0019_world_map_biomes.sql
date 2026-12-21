PRAGMA foreign_keys = ON;

-- Hylex World v2: biomas, mosaicos ecológicos e visibilidade separada entre Mestres e jogadores.
CREATE TABLE IF NOT EXISTS world_map_biomes (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  family TEXT NOT NULL DEFAULT 'natural',
  subtype TEXT NOT NULL DEFAULT 'temperate-forest',
  climate TEXT NOT NULL DEFAULT '',
  ecology_scale TEXT NOT NULL DEFAULT 'normal',
  vegetation_scale TEXT NOT NULL DEFAULT 'normal',
  fauna_scale TEXT NOT NULL DEFAULT 'normal',
  magic_intensity INTEGER NOT NULL DEFAULT 0 CHECK(magic_intensity BETWEEN 0 AND 100),
  danger_level INTEGER NOT NULL DEFAULT 1 CHECK(danger_level BETWEEN 1 AND 5),
  fertility INTEGER NOT NULL DEFAULT 50 CHECK(fertility BETWEEN 0 AND 100),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  color TEXT NOT NULL DEFAULT '#5b8065',
  polygon_json TEXT NOT NULL DEFAULT '[]',
  traits_json TEXT NOT NULL DEFAULT '[]',
  flora_json TEXT NOT NULL DEFAULT '[]',
  fauna_json TEXT NOT NULL DEFAULT '[]',
  resources_json TEXT NOT NULL DEFAULT '[]',
  player_description TEXT NOT NULL DEFAULT '',
  discovery_hint TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_world_biomes_map ON world_map_biomes(map_id, visibility);
CREATE INDEX IF NOT EXISTS idx_world_biomes_region ON world_map_biomes(region_id, is_primary);
CREATE INDEX IF NOT EXISTS idx_world_biomes_subtype ON world_map_biomes(subtype);
