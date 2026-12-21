PRAGMA foreign_keys = ON;

-- Hylex World Part 4: economia regional, recursos, ecologia, encontros,
-- recompensas e exploração integrada às fichas de personagem.
CREATE TABLE IF NOT EXISTS world_region_economy (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  prosperity_index INTEGER NOT NULL DEFAULT 50 CHECK(prosperity_index BETWEEN 0 AND 100),
  food_security INTEGER NOT NULL DEFAULT 50 CHECK(food_security BETWEEN 0 AND 100),
  resource_availability INTEGER NOT NULL DEFAULT 50 CHECK(resource_availability BETWEEN 0 AND 100),
  infrastructure_index INTEGER NOT NULL DEFAULT 50 CHECK(infrastructure_index BETWEEN 0 AND 100),
  trade_access INTEGER NOT NULL DEFAULT 50 CHECK(trade_access BETWEEN 0 AND 100),
  crime_index INTEGER NOT NULL DEFAULT 0 CHECK(crime_index BETWEEN 0 AND 100),
  stability_index INTEGER NOT NULL DEFAULT 50 CHECK(stability_index BETWEEN 0 AND 100),
  population_pressure INTEGER NOT NULL DEFAULT 50 CHECK(population_pressure BETWEEN 0 AND 100),
  price_modifier INTEGER NOT NULL DEFAULT 100 CHECK(price_modifier BETWEEN 25 AND 500),
  public_summary TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  last_simulated_at TEXT,
  updated_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(map_id, region_id)
);
CREATE INDEX IF NOT EXISTS idx_world_economy_map ON world_region_economy(map_id, prosperity_index);

CREATE TABLE IF NOT EXISTS world_resources (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  biome_id TEXT REFERENCES world_map_biomes(id) ON DELETE SET NULL,
  resource_key TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'misc' CHECK(category IN ('food','herb','mineral','wood','crystal','arcane','water','creature','material','misc')),
  abundance INTEGER NOT NULL DEFAULT 50 CHECK(abundance BETWEEN 0 AND 100),
  stock INTEGER NOT NULL DEFAULT 100 CHECK(stock >= 0),
  max_stock INTEGER NOT NULL DEFAULT 100 CHECK(max_stock >= 0),
  regeneration_per_day INTEGER NOT NULL DEFAULT 0 CHECK(regeneration_per_day >= 0),
  extraction_difficulty INTEGER NOT NULL DEFAULT 20 CHECK(extraction_difficulty BETWEEN 0 AND 100),
  unit_value INTEGER NOT NULL DEFAULT 1 CHECK(unit_value >= 0),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  public_description TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(region_id, resource_key)
);
CREATE INDEX IF NOT EXISTS idx_world_resources_map ON world_resources(map_id, visibility, active);
CREATE INDEX IF NOT EXISTS idx_world_resources_region ON world_resources(region_id, category);

CREATE TABLE IF NOT EXISTS world_resource_harvests (
  id TEXT PRIMARY KEY,
  resource_id TEXT NOT NULL REFERENCES world_resources(id) ON DELETE CASCADE,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  method TEXT NOT NULL DEFAULT 'coleta',
  attribute_key TEXT NOT NULL DEFAULT 'perception',
  attribute_value INTEGER NOT NULL DEFAULT 10,
  raw_roll INTEGER NOT NULL CHECK(raw_roll BETWEEN 1 AND 100),
  success_chance INTEGER NOT NULL CHECK(success_chance BETWEEN 5 AND 95),
  quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0),
  outcome TEXT NOT NULL CHECK(outcome IN ('success','failed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_harvest_character ON world_resource_harvests(character_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_harvest_resource ON world_resource_harvests(resource_id, created_at DESC);

CREATE TABLE IF NOT EXISTS world_ecology_profiles (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  biome_id TEXT REFERENCES world_map_biomes(id) ON DELETE SET NULL,
  entity_id TEXT NOT NULL UNIQUE REFERENCES world_entities(id) ON DELETE CASCADE,
  population_estimate INTEGER NOT NULL DEFAULT 1 CHECK(population_estimate >= 0),
  behavior TEXT NOT NULL DEFAULT 'territorial' CHECK(behavior IN ('passive','defensive','territorial','aggressive','migratory','symbiotic','domesticated','anomalous')),
  activity_state TEXT NOT NULL DEFAULT 'active' CHECK(activity_state IN ('active','dormant','migrating','hibernating','declining','extinct')),
  diet TEXT NOT NULL DEFAULT 'variada',
  habitat_dependency TEXT NOT NULL DEFAULT '',
  territory_radius INTEGER NOT NULL DEFAULT 10 CHECK(territory_radius BETWEEN 0 AND 100),
  tameness INTEGER NOT NULL DEFAULT 0 CHECK(tameness BETWEEN 0 AND 100),
  reproduction_rate INTEGER NOT NULL DEFAULT 0 CHECK(reproduction_rate BETWEEN 0 AND 100),
  danger_modifier INTEGER NOT NULL DEFAULT 0 CHECK(danger_modifier BETWEEN -5 AND 5),
  population_trend TEXT NOT NULL DEFAULT 'stable' CHECK(population_trend IN ('stable','growing','declining')),
  seasonality_json TEXT NOT NULL DEFAULT '{}',
  behavior_json TEXT NOT NULL DEFAULT '{}',
  public_summary TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  last_simulated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_ecology_region ON world_ecology_profiles(region_id, activity_state);

CREATE TABLE IF NOT EXISTS world_rewards (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  entity_id TEXT REFERENCES world_entities(id) ON DELETE CASCADE,
  discovery_id TEXT REFERENCES world_discoveries(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  reward_type TEXT NOT NULL DEFAULT 'item' CHECK(reward_type IN ('item','currency','resource','unlock','custom')),
  item_name TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity >= 0),
  currency_amount INTEGER NOT NULL DEFAULT 0 CHECK(currency_amount >= 0),
  description TEXT NOT NULL DEFAULT '',
  conditions_json TEXT NOT NULL DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'hinted' CHECK(visibility IN ('public','hinted','hidden','secret')),
  repeatable INTEGER NOT NULL DEFAULT 0 CHECK(repeatable IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK(entity_id IS NOT NULL OR discovery_id IS NOT NULL OR region_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_world_rewards_entity ON world_rewards(entity_id, active);
CREATE INDEX IF NOT EXISTS idx_world_rewards_discovery ON world_rewards(discovery_id, active);

CREATE TABLE IF NOT EXISTS world_encounters (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  entity_id TEXT REFERENCES world_entities(id) ON DELETE SET NULL,
  character_id TEXT REFERENCES scene_characters(id) ON DELETE SET NULL,
  initiated_by TEXT REFERENCES users(id),
  encounter_type TEXT NOT NULL DEFAULT 'creature' CHECK(encounter_type IN ('creature','boss','social','environmental','discovery')),
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','active','resolved','cancelled')),
  outcome TEXT NOT NULL DEFAULT '',
  difficulty INTEGER NOT NULL DEFAULT 1 CHECK(difficulty BETWEEN 1 AND 10),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK(is_public IN (0,1)),
  player_summary TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_encounters_map ON world_encounters(map_id, status, is_public);
CREATE INDEX IF NOT EXISTS idx_world_encounters_entity ON world_encounters(entity_id, created_at DESC);

CREATE TABLE IF NOT EXISTS world_reward_claims (
  id TEXT PRIMARY KEY,
  reward_id TEXT NOT NULL REFERENCES world_rewards(id) ON DELETE CASCADE,
  encounter_id TEXT REFERENCES world_encounters(id) ON DELETE SET NULL,
  discovery_id TEXT REFERENCES world_discoveries(id) ON DELETE SET NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity >= 0),
  delivery_status TEXT NOT NULL DEFAULT 'issued' CHECK(delivery_status IN ('issued','pending','revoked')),
  delivery_note TEXT NOT NULL DEFAULT '',
  is_repeatable INTEGER NOT NULL DEFAULT 0 CHECK(is_repeatable IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_claim_character ON world_reward_claims(character_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_claim_reward ON world_reward_claims(reward_id, character_id);
-- Reserva idempotente: uma recompensa não repetível só pode ser reclamada uma vez por personagem.
CREATE UNIQUE INDEX IF NOT EXISTS idx_world_reward_once_per_character ON world_reward_claims(reward_id,character_id) WHERE is_repeatable=0 AND delivery_status<>'revoked';

CREATE TABLE IF NOT EXISTS world_exploration_attempts (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  discovery_id TEXT REFERENCES world_discoveries(id) ON DELETE SET NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK(method IN ('observation','investigation','arcana','survival')),
  attribute_key TEXT NOT NULL,
  attribute_value INTEGER NOT NULL DEFAULT 0,
  raw_roll INTEGER NOT NULL CHECK(raw_roll BETWEEN 1 AND 100),
  target_chance INTEGER NOT NULL CHECK(target_chance BETWEEN 5 AND 95),
  outcome TEXT NOT NULL CHECK(outcome IN ('success','partial','failed')),
  player_result TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_exploration_character ON world_exploration_attempts(character_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_exploration_discovery ON world_exploration_attempts(discovery_id, created_at DESC);


-- Histórico auditável de ciclos ecológicos avançados manualmente pelo Mestre.
CREATE TABLE IF NOT EXISTS world_ecology_history (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES world_ecology_profiles(id) ON DELETE CASCADE,
  entity_id TEXT NOT NULL REFERENCES world_entities(id) ON DELETE CASCADE,
  days_advanced INTEGER NOT NULL CHECK(days_advanced BETWEEN 1 AND 365),
  population_before INTEGER NOT NULL CHECK(population_before >= 0),
  population_after INTEGER NOT NULL CHECK(population_after >= 0),
  population_delta INTEGER NOT NULL,
  habitat_score INTEGER NOT NULL CHECK(habitat_score BETWEEN 0 AND 100),
  trend_before TEXT NOT NULL,
  trend_after TEXT NOT NULL,
  simulation_note TEXT NOT NULL DEFAULT '',
  advanced_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_ecology_history_profile ON world_ecology_history(profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_ecology_history_map ON world_ecology_history(map_id, created_at DESC);
