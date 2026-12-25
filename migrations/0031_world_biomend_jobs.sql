-- HYLEX MAPS — ETAPA 8 / BIOMEND
-- Diagnósticos ecológicos retomáveis e propostas de restauração aprovadas pelo Mestre.
CREATE TABLE IF NOT EXISTS world_biomend_jobs (
  id TEXT PRIMARY KEY,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','processing','completed','failed','cancelled')),
  cursor_id TEXT NOT NULL DEFAULT '',
  total INTEGER NOT NULL DEFAULT 0 CHECK(total >= 0),
  processed INTEGER NOT NULL DEFAULT 0 CHECK(processed >= 0),
  findings_count INTEGER NOT NULL DEFAULT 0 CHECK(findings_count >= 0),
  summary_json TEXT NOT NULL DEFAULT '{}',
  error_text TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_world_biomend_jobs_map ON world_biomend_jobs(map_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_world_biomend_one_active_job ON world_biomend_jobs(map_id) WHERE status IN ('queued','processing');

CREATE TABLE IF NOT EXISTS world_biomend_findings (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES world_biomend_jobs(id) ON DELETE CASCADE,
  map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE,
  biome_id TEXT NOT NULL REFERENCES world_map_biomes(id) ON DELETE CASCADE,
  region_id TEXT REFERENCES world_map_regions(id) ON DELETE SET NULL,
  biome_name TEXT NOT NULL,
  climate_class TEXT NOT NULL DEFAULT 'unknown',
  health_score INTEGER NOT NULL CHECK(health_score BETWEEN 0 AND 100),
  climate_fit INTEGER NOT NULL CHECK(climate_fit BETWEEN 0 AND 100),
  resource_score INTEGER NOT NULL CHECK(resource_score BETWEEN 0 AND 100),
  biodiversity_score INTEGER NOT NULL CHECK(biodiversity_score BETWEEN 0 AND 100),
  severity TEXT NOT NULL CHECK(severity IN ('stable','watch','stressed','critical')),
  recommendations_json TEXT NOT NULL DEFAULT '[]',
  proposed_fertility INTEGER NOT NULL CHECK(proposed_fertility BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','applied','dismissed')),
  applied_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(job_id,biome_id)
);
CREATE INDEX IF NOT EXISTS idx_world_biomend_findings_job ON world_biomend_findings(job_id,severity,status);
CREATE INDEX IF NOT EXISTS idx_world_biomend_findings_map ON world_biomend_findings(map_id,status);
