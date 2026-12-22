-- HYLEX WORLD ENGINE 2.0 — ETAPA 9
-- Progresso persistente de exploração consolidado por personagem e descoberta.
-- Mantém world_exploration_attempts como histórico bruto e não altera registros antigos.
CREATE TABLE IF NOT EXISTS world_exploration_progress (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  discovery_id TEXT NOT NULL REFERENCES world_discoveries(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'attempted' CHECK(status IN ('attempted','discovered')),
  attempts_count INTEGER NOT NULL DEFAULT 0 CHECK(attempts_count >= 0),
  successes_count INTEGER NOT NULL DEFAULT 0 CHECK(successes_count >= 0),
  partials_count INTEGER NOT NULL DEFAULT 0 CHECK(partials_count >= 0),
  failures_count INTEGER NOT NULL DEFAULT 0 CHECK(failures_count >= 0),
  last_method TEXT NOT NULL DEFAULT '',
  last_attribute_key TEXT NOT NULL DEFAULT '',
  last_attribute_value INTEGER NOT NULL DEFAULT 0,
  last_raw_roll INTEGER CHECK(last_raw_roll IS NULL OR last_raw_roll BETWEEN 1 AND 100),
  last_target_chance INTEGER CHECK(last_target_chance IS NULL OR last_target_chance BETWEEN 5 AND 95),
  last_outcome TEXT NOT NULL DEFAULT 'failed' CHECK(last_outcome IN ('success','partial','failed','master-granted')),
  first_attempt_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_attempt_at TEXT NOT NULL DEFAULT (datetime('now')),
  discovered_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(discovery_id, character_id)
);
CREATE INDEX IF NOT EXISTS idx_world_exploration_progress_map ON world_exploration_progress(map_id, status, last_attempt_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_exploration_progress_character ON world_exploration_progress(character_id, last_attempt_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_exploration_progress_user ON world_exploration_progress(user_id, map_id, last_attempt_at DESC);
