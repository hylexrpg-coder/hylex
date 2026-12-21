PRAGMA foreign_keys = ON;

-- Hylex World v3: civilizações, assentamentos, redes rúnicas, entidades vivas e descobertas.
CREATE TABLE IF NOT EXISTS world_civilizations (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  biome_id TEXT REFERENCES world_map_biomes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  species TEXT NOT NULL DEFAULT '',
  civilization_type TEXT NOT NULL DEFAULT 'surface' CHECK(civilization_type IN ('surface','underground','nomadic','hidden','isolated','submerged','aerial')),
  population_estimate INTEGER NOT NULL DEFAULT 0 CHECK(population_estimate>=0),
  government TEXT NOT NULL DEFAULT '',
  social_structure TEXT NOT NULL DEFAULT '',
  culture TEXT NOT NULL DEFAULT '',
  disposition TEXT NOT NULL DEFAULT 'neutral' CHECK(disposition IN ('friendly','neutral','hostile','wary','unknown')),
  technology_level TEXT NOT NULL DEFAULT 'variável',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  player_name TEXT NOT NULL DEFAULT '',
  player_description TEXT NOT NULL DEFAULT '',
  reveal_conditions_json TEXT NOT NULL DEFAULT '{}',
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_civilizations_map ON world_civilizations(map_id,visibility);
CREATE INDEX IF NOT EXISTS idx_world_civilizations_region ON world_civilizations(region_id);

CREATE TABLE IF NOT EXISTS world_settlements (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  biome_id TEXT REFERENCES world_map_biomes(id) ON DELETE SET NULL,
  civilization_id TEXT REFERENCES world_civilizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  settlement_type TEXT NOT NULL DEFAULT 'village' CHECK(settlement_type IN ('metropolis','city','town','village','outpost','ruins','underground-city','camp','sanctuary','hidden-site')),
  surface_status TEXT NOT NULL DEFAULT 'inhabited' CHECK(surface_status IN ('inhabited','abandoned','ruins','hidden','underground','nomadic','sealed')),
  concealment TEXT NOT NULL DEFAULT 'none' CHECK(concealment IN ('none','disguised','underground','magical','illusory','remote','sealed')),
  x REAL NOT NULL DEFAULT 0.5 CHECK(x BETWEEN 0 AND 1),
  y REAL NOT NULL DEFAULT 0.5 CHECK(y BETWEEN 0 AND 1),
  population_estimate INTEGER NOT NULL DEFAULT 0 CHECK(population_estimate>=0),
  infrastructure INTEGER NOT NULL DEFAULT 0 CHECK(infrastructure BETWEEN 0 AND 100),
  prosperity INTEGER NOT NULL DEFAULT 0 CHECK(prosperity BETWEEN 0 AND 100),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  player_name TEXT NOT NULL DEFAULT '',
  player_description TEXT NOT NULL DEFAULT '',
  access_conditions TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_settlements_map ON world_settlements(map_id,visibility);
CREATE INDEX IF NOT EXISTS idx_world_settlements_region ON world_settlements(region_id);
CREATE INDEX IF NOT EXISTS idx_world_settlements_civilization ON world_settlements(civilization_id);

CREATE TABLE IF NOT EXISTS world_rune_networks (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  civilization_id TEXT REFERENCES world_civilizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  network_type TEXT NOT NULL DEFAULT 'teleportation' CHECK(network_type IN ('teleportation','communication','warding','transport','unknown')),
  activation_requirement TEXT NOT NULL DEFAULT '',
  access_rule TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'secret' CHECK(visibility IN ('public','hinted','hidden','secret')),
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_rune_networks_map ON world_rune_networks(map_id,visibility);

CREATE TABLE IF NOT EXISTS world_rune_nodes (
  id TEXT PRIMARY KEY,
  network_id TEXT NOT NULL REFERENCES world_rune_networks(id) ON DELETE CASCADE,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  settlement_id TEXT REFERENCES world_settlements(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  pair_key TEXT NOT NULL DEFAULT '',
  x REAL NOT NULL DEFAULT 0.5 CHECK(x BETWEEN 0 AND 1),
  y REAL NOT NULL DEFAULT 0.5 CHECK(y BETWEEN 0 AND 1),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','dormant','damaged','sealed')),
  activation_hint TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_rune_nodes_network ON world_rune_nodes(network_id,pair_key);

CREATE TABLE IF NOT EXISTS world_entities (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  biome_id TEXT REFERENCES world_map_biomes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  species TEXT NOT NULL DEFAULT '',
  entity_kind TEXT NOT NULL DEFAULT 'creature' CHECK(entity_kind IN ('creature','boss','guardian','phenomenon')),
  classification TEXT NOT NULL DEFAULT '',
  threat_level INTEGER NOT NULL DEFAULT 1 CHECK(threat_level BETWEEN 1 AND 10),
  x REAL NOT NULL DEFAULT 0.5 CHECK(x BETWEEN 0 AND 1),
  y REAL NOT NULL DEFAULT 0.5 CHECK(y BETWEEN 0 AND 1),
  temperament TEXT NOT NULL DEFAULT 'indefinido',
  personality_json TEXT NOT NULL DEFAULT '{}',
  behavior_json TEXT NOT NULL DEFAULT '{}',
  lifecycle_json TEXT NOT NULL DEFAULT '{}',
  cycle_state TEXT NOT NULL DEFAULT 'stable',
  next_cycle_at TEXT,
  egg_available_at TEXT,
  reward_json TEXT NOT NULL DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'hinted' CHECK(visibility IN ('public','hinted','hidden','secret')),
  player_name TEXT NOT NULL DEFAULT '',
  player_description TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_entities_map ON world_entities(map_id,visibility);
CREATE INDEX IF NOT EXISTS idx_world_entities_region ON world_entities(region_id);
CREATE INDEX IF NOT EXISTS idx_world_entities_cycle ON world_entities(next_cycle_at);

CREATE TABLE IF NOT EXISTS world_discoveries (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  biome_id TEXT REFERENCES world_map_biomes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  discovery_type TEXT NOT NULL DEFAULT 'secret-place',
  status TEXT NOT NULL DEFAULT 'undiscovered' CHECK(status IN ('undiscovered','discovered','sealed','expired')),
  visibility TEXT NOT NULL DEFAULT 'hidden' CHECK(visibility IN ('public','hinted','hidden','secret')),
  x REAL NOT NULL DEFAULT 0.5 CHECK(x BETWEEN 0 AND 1),
  y REAL NOT NULL DEFAULT 0.5 CHECK(y BETWEEN 0 AND 1),
  observation_dc INTEGER NOT NULL DEFAULT 10 CHECK(observation_dc BETWEEN 0 AND 100),
  investigation_dc INTEGER NOT NULL DEFAULT 10 CHECK(investigation_dc BETWEEN 0 AND 100),
  magic_dc INTEGER NOT NULL DEFAULT 0 CHECK(magic_dc BETWEEN 0 AND 100),
  conditions_json TEXT NOT NULL DEFAULT '{}',
  reward_json TEXT NOT NULL DEFAULT '{}',
  reveals_json TEXT NOT NULL DEFAULT '{}',
  player_hint TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  discovered_at TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_discoveries_map ON world_discoveries(map_id,visibility,status);
CREATE INDEX IF NOT EXISTS idx_world_discoveries_region ON world_discoveries(region_id);

CREATE TABLE IF NOT EXISTS world_discovery_records (
  id TEXT PRIMARY KEY,
  discovery_id TEXT NOT NULL REFERENCES world_discoveries(id) ON DELETE CASCADE,
  recorded_by TEXT REFERENCES users(id),
  character_name TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL DEFAULT '',
  outcome TEXT NOT NULL DEFAULT 'success' CHECK(outcome IN ('success','partial','failed','master-granted')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_discovery_records_discovery ON world_discovery_records(discovery_id,created_at);
