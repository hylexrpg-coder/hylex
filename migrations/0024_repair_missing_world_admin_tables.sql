PRAGMA foreign_keys = ON;

-- Migration corretiva idempotente para instalações em que as migrations 0021
-- e/ou 0023 foram aplicadas parcialmente. Não remove nem altera dados existentes.
-- Execute uma única vez APÓS 0023 somente quando /api/status apontar estas tabelas.

-- Módulo de exploração: tentativas realizadas por personagens.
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
CREATE INDEX IF NOT EXISTS idx_world_exploration_character
  ON world_exploration_attempts(character_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_exploration_discovery
  ON world_exploration_attempts(discovery_id, created_at DESC);

-- Histórico auditável de ciclos ecológicos avançados pelo Mestre.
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
CREATE INDEX IF NOT EXISTS idx_world_ecology_history_profile
  ON world_ecology_history(profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_world_ecology_history_map
  ON world_ecology_history(map_id, created_at DESC);

-- Reservas temporárias de edição para administração compartilhada.
CREATE TABLE IF NOT EXISTS hv_admin_edit_locks (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK(target_type IN ('role','world_map','user')),
  target_id TEXT NOT NULL,
  holder_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lock_token TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(target_type,target_id)
);
CREATE INDEX IF NOT EXISTS idx_hv_admin_edit_locks_expiry
  ON hv_admin_edit_locks(expires_at);
CREATE INDEX IF NOT EXISTS idx_hv_admin_edit_locks_holder
  ON hv_admin_edit_locks(holder_user_id,expires_at);

-- Snapshots de alterações administrativas que admitem reversão segura.
CREATE TABLE IF NOT EXISTS hv_admin_change_sets (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  action TEXT NOT NULL,
  before_json TEXT NOT NULL DEFAULT '{}',
  after_json TEXT NOT NULL DEFAULT '{}',
  reversible INTEGER NOT NULL DEFAULT 0 CHECK(reversible IN (0,1)),
  status TEXT NOT NULL DEFAULT 'applied' CHECK(status IN ('applied','reverted','conflict')),
  reverted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reverted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_hv_admin_change_sets_target
  ON hv_admin_change_sets(target_type,target_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hv_admin_change_sets_status
  ON hv_admin_change_sets(status,reversible,created_at DESC);

-- Recria as proteções mesmo se a execução anterior de 0023 tiver sido interrompida
-- após a criação das tabelas, mas antes da criação dos triggers.
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT,'Registros de auditoria são imutáveis.');
END;
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT,'Registros de auditoria não podem ser removidos.');
END;
CREATE TRIGGER IF NOT EXISTS trg_hv_admin_change_snapshot_immutable
BEFORE UPDATE OF id,actor_user_id,target_type,target_id,action,before_json,after_json,reversible,created_at ON hv_admin_change_sets
BEGIN
  SELECT RAISE(ABORT,'Snapshots administrativos são imutáveis.');
END;
CREATE TRIGGER IF NOT EXISTS trg_hv_admin_change_no_delete
BEFORE DELETE ON hv_admin_change_sets
BEGIN
  SELECT RAISE(ABORT,'Snapshots administrativos não podem ser removidos.');
END;
