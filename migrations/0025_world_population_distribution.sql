PRAGMA foreign_keys = ON;

-- Hylex World v4: distribuição espacial de povos, raças, sub-raças e minorias.
CREATE TABLE IF NOT EXISTS world_population_regions (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  civilization_id TEXT REFERENCES world_civilizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL DEFAULT '',
  race TEXT NOT NULL,
  subrace TEXT NOT NULL DEFAULT '',
  distribution_type TEXT NOT NULL DEFAULT 'majority' CHECK(distribution_type IN ('indigenous','majority','minority','diaspora','nomadic','seasonal','isolated')),
  population_estimate INTEGER NOT NULL DEFAULT 0 CHECK(population_estimate>=0),
  share_percent REAL NOT NULL DEFAULT 0 CHECK(share_percent>=0 AND share_percent<=100),
  x REAL NOT NULL DEFAULT 0.5 CHECK(x BETWEEN 0 AND 1),
  y REAL NOT NULL DEFAULT 0.5 CHECK(y BETWEEN 0 AND 1),
  influence_radius REAL NOT NULL DEFAULT 0.12 CHECK(influence_radius>=0 AND influence_radius<=1),
  adaptation TEXT NOT NULL DEFAULT '',
  culture_note TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_population_map ON world_population_regions(map_id,visibility,race);
CREATE INDEX IF NOT EXISTS idx_world_population_region ON world_population_regions(region_id,distribution_type);
CREATE INDEX IF NOT EXISTS idx_world_population_civilization ON world_population_regions(civilization_id);
