PRAGMA foreign_keys = ON;

-- Hylex World Parte 5: política, guerras com múltiplas frentes, controle territorial
-- e relógio próprio de simulação. Eventos e mudanças territoriais permanecem auditáveis.

CREATE TABLE IF NOT EXISTS world_simulation_state (
  map_id TEXT PRIMARY KEY REFERENCES world_maps(id) ON DELETE CASCADE,
  world_day INTEGER NOT NULL DEFAULT 1 CHECK(world_day >= 1),
  current_cycle INTEGER NOT NULL DEFAULT 0 CHECK(current_cycle >= 0),
  mode TEXT NOT NULL DEFAULT 'paused' CHECK(mode IN ('paused','manual','automatic')),
  days_per_tick INTEGER NOT NULL DEFAULT 1 CHECK(days_per_tick BETWEEN 1 AND 365),
  interval_minutes INTEGER NOT NULL DEFAULT 60 CHECK(interval_minutes BETWEEN 15 AND 10080),
  last_tick_at TEXT,
  next_tick_at TEXT,
  updated_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_simulation_due ON world_simulation_state(mode,next_tick_at);

CREATE TABLE IF NOT EXISTS world_civilization_stats (
  id TEXT PRIMARY KEY,
  civilization_id TEXT NOT NULL UNIQUE REFERENCES world_civilizations(id) ON DELETE CASCADE,
  population INTEGER NOT NULL DEFAULT 0 CHECK(population >= 0),
  military_power INTEGER NOT NULL DEFAULT 100 CHECK(military_power >= 0),
  treasury INTEGER NOT NULL DEFAULT 0 CHECK(treasury >= 0),
  morale INTEGER NOT NULL DEFAULT 50 CHECK(morale BETWEEN 0 AND 100),
  supplies INTEGER NOT NULL DEFAULT 60 CHECK(supplies BETWEEN 0 AND 100),
  stability INTEGER NOT NULL DEFAULT 50 CHECK(stability BETWEEN 0 AND 100),
  updated_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_civ_stats_power ON world_civilization_stats(military_power);

CREATE TABLE IF NOT EXISTS world_political_relations (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  civilization_a_id TEXT NOT NULL REFERENCES world_civilizations(id) ON DELETE CASCADE,
  civilization_b_id TEXT NOT NULL REFERENCES world_civilizations(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL DEFAULT 'neutral' CHECK(relation_type IN ('alliance','trade','neutral','rivalry','hostile','vassal','war')),
  tension INTEGER NOT NULL DEFAULT 25 CHECK(tension BETWEEN 0 AND 100),
  treaty_name TEXT NOT NULL DEFAULT '',
  public_summary TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  updated_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK(civilization_a_id <> civilization_b_id),
  UNIQUE(map_id,civilization_a_id,civilization_b_id)
);
CREATE INDEX IF NOT EXISTS idx_world_relations_map ON world_political_relations(map_id,relation_type,tension);

CREATE TABLE IF NOT EXISTS world_wars (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cause TEXT NOT NULL DEFAULT '',
  aggressor_civilization_id TEXT NOT NULL REFERENCES world_civilizations(id) ON DELETE RESTRICT,
  defender_civilization_id TEXT NOT NULL REFERENCES world_civilizations(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','ceasefire','ended')),
  started_world_day INTEGER NOT NULL DEFAULT 1 CHECK(started_world_day >= 1),
  ended_world_day INTEGER,
  escalation_level INTEGER NOT NULL DEFAULT 40 CHECK(escalation_level BETWEEN 0 AND 100),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  public_summary TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK(aggressor_civilization_id <> defender_civilization_id)
);
CREATE INDEX IF NOT EXISTS idx_world_wars_map ON world_wars(map_id,status,visibility);
CREATE INDEX IF NOT EXISTS idx_world_wars_parties ON world_wars(aggressor_civilization_id,defender_civilization_id,status);

CREATE TABLE IF NOT EXISTS world_war_fronts (
  id TEXT PRIMARY KEY,
  war_id TEXT NOT NULL REFERENCES world_wars(id) ON DELETE CASCADE,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','attacker_advance','defender_advance','resolved','withdrawn')),
  control_side TEXT NOT NULL DEFAULT 'defender' CHECK(control_side IN ('attacker','defender','neutral')),
  frontline_score INTEGER NOT NULL DEFAULT 0 CHECK(frontline_score BETWEEN -100 AND 100),
  intensity INTEGER NOT NULL DEFAULT 3 CHECK(intensity BETWEEN 1 AND 5),
  danger_level INTEGER NOT NULL DEFAULT 3 CHECK(danger_level BETWEEN 1 AND 5),
  x REAL NOT NULL DEFAULT 0.5 CHECK(x BETWEEN 0 AND 1),
  y REAL NOT NULL DEFAULT 0.5 CHECK(y BETWEEN 0 AND 1),
  is_public INTEGER NOT NULL DEFAULT 1 CHECK(is_public IN (0,1)),
  public_summary TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_fronts_war ON world_war_fronts(war_id,status);
CREATE INDEX IF NOT EXISTS idx_world_fronts_map ON world_war_fronts(map_id,is_public,status);
CREATE INDEX IF NOT EXISTS idx_world_fronts_region ON world_war_fronts(region_id,status);

CREATE TABLE IF NOT EXISTS world_territory_control (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  controller_civilization_id TEXT REFERENCES world_civilizations(id) ON DELETE SET NULL,
  control_status TEXT NOT NULL DEFAULT 'controlled' CHECK(control_status IN ('controlled','occupied','disputed','uncontrolled')),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hidden','secret')),
  changed_world_day INTEGER NOT NULL DEFAULT 1 CHECK(changed_world_day >= 1),
  notes TEXT NOT NULL DEFAULT '',
  updated_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(map_id,region_id)
);
CREATE INDEX IF NOT EXISTS idx_world_control_map ON world_territory_control(map_id,control_status);
CREATE INDEX IF NOT EXISTS idx_world_control_civ ON world_territory_control(controller_civilization_id);

CREATE TABLE IF NOT EXISTS world_territory_history (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT NOT NULL REFERENCES world_map_regions(id) ON DELETE CASCADE,
  previous_controller_id TEXT REFERENCES world_civilizations(id) ON DELETE SET NULL,
  new_controller_id TEXT REFERENCES world_civilizations(id) ON DELETE SET NULL,
  control_status TEXT NOT NULL DEFAULT 'controlled',
  reason TEXT NOT NULL DEFAULT '',
  world_day INTEGER NOT NULL DEFAULT 1 CHECK(world_day >= 1),
  changed_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_territory_history_region ON world_territory_history(region_id,created_at DESC);

CREATE TABLE IF NOT EXISTS world_world_events (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  war_id TEXT REFERENCES world_wars(id) ON DELETE SET NULL,
  front_id TEXT REFERENCES world_war_fronts(id) ON DELETE SET NULL,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL DEFAULT 'world_event',
  world_day INTEGER NOT NULL DEFAULT 1 CHECK(world_day >= 1),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','hinted','hidden','secret')),
  public_summary TEXT NOT NULL DEFAULT '',
  master_notes TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_events_map ON world_world_events(map_id,visibility,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_events_war ON world_world_events(war_id,created_at DESC);

CREATE TABLE IF NOT EXISTS world_simulation_cycles (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  cycle_number INTEGER NOT NULL CHECK(cycle_number >= 1),
  day_start INTEGER NOT NULL CHECK(day_start >= 1),
  day_end INTEGER NOT NULL CHECK(day_end >= day_start),
  days_advanced INTEGER NOT NULL CHECK(days_advanced BETWEEN 1 AND 365),
  source TEXT NOT NULL DEFAULT 'manual' CHECK(source IN ('manual','automatic')),
  status TEXT NOT NULL DEFAULT 'processing' CHECK(status IN ('processing','completed','failed')),
  summary_json TEXT NOT NULL DEFAULT '{}',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT,
  UNIQUE(map_id,cycle_number)
);
CREATE INDEX IF NOT EXISTS idx_world_sim_cycles_map ON world_simulation_cycles(map_id,cycle_number DESC);
