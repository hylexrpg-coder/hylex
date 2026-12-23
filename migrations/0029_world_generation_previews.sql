-- HYLEX MAPS — ETAPA 5
-- Prévia validada, aprovação única e expiração de gerações pendentes.
CREATE TABLE IF NOT EXISTS world_generation_previews (
  id TEXT PRIMARY KEY,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seed TEXT NOT NULL,
  config_json TEXT NOT NULL,
  module_seed_revisions_json TEXT NOT NULL DEFAULT '{}',
  generation_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','approved','discarded','expired')),
  expires_at TEXT NOT NULL,
  approved_world_id TEXT REFERENCES world_maps(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_world_generation_previews_owner ON world_generation_previews(created_by,status,expires_at);
CREATE INDEX IF NOT EXISTS idx_world_generation_previews_expiry ON world_generation_previews(status,expires_at);
