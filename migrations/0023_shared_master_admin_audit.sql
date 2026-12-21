PRAGMA foreign_keys = ON;

-- Parte 6: administração compartilhada por até três Mestres ativos.
-- O primeiro Mestre existente vira responsável principal; os demais permanecem Mestres.
CREATE TABLE IF NOT EXISTS hv_platform_admins (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  access_level TEXT NOT NULL DEFAULT 'master' CHECK(access_level IN ('owner','master')),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
  granted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_hv_platform_admin_single_owner
  ON hv_platform_admins(access_level) WHERE access_level='owner';
CREATE INDEX IF NOT EXISTS idx_hv_platform_admin_status
  ON hv_platform_admins(status,access_level,created_at);

WITH ranked_active_legacy_masters AS (
  SELECT id,ROW_NUMBER() OVER (ORDER BY created_at,id) AS active_rank
  FROM users WHERE role='master' AND status='active'
)
INSERT OR IGNORE INTO hv_platform_admins(id,user_id,access_level,status,granted_by,created_at)
SELECT 'platform-admin-'||u.id,u.id,
  CASE WHEN u.id=(SELECT id FROM ranked_active_legacy_masters WHERE active_rank=1) THEN 'owner' ELSE 'master' END,
  CASE WHEN u.status='active' AND COALESCE(r.active_rank,4)<=3 THEN 'active' ELSE 'suspended' END,
  NULL,u.created_at
FROM users u LEFT JOIN ranked_active_legacy_masters r ON r.id=u.id
WHERE u.role='master';

CREATE TRIGGER IF NOT EXISTS trg_hv_platform_admin_max_active_insert
BEFORE INSERT ON hv_platform_admins
WHEN NEW.status='active' AND (SELECT COUNT(*) FROM hv_platform_admins WHERE status='active')>=3
BEGIN SELECT RAISE(ABORT,'Limite de três Mestres ativos atingido.'); END;
CREATE TRIGGER IF NOT EXISTS trg_hv_platform_admin_max_active_update
BEFORE UPDATE OF status ON hv_platform_admins
WHEN OLD.status<>'active' AND NEW.status='active'
 AND (SELECT COUNT(*) FROM hv_platform_admins WHERE status='active')>=3
BEGIN SELECT RAISE(ABORT,'Limite de três Mestres ativos atingido.'); END;
CREATE TRIGGER IF NOT EXISTS trg_hv_platform_admin_owner_immutable_update
BEFORE UPDATE OF access_level,status ON hv_platform_admins
WHEN OLD.access_level='owner' AND (NEW.access_level<>'owner' OR NEW.status<>'active')
BEGIN SELECT RAISE(ABORT,'O responsável principal não pode ser rebaixado ou suspenso.'); END;
CREATE TRIGGER IF NOT EXISTS trg_hv_platform_admin_owner_immutable_delete
BEFORE DELETE ON hv_platform_admins
WHEN OLD.access_level='owner'
BEGIN SELECT RAISE(ABORT,'O responsável principal não pode ser removido.'); END;

-- Reservas de edição com expiração: impedem que dois Mestres sobrescrevam o mesmo alvo.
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
CREATE INDEX IF NOT EXISTS idx_hv_admin_edit_locks_expiry ON hv_admin_edit_locks(expires_at);
CREATE INDEX IF NOT EXISTS idx_hv_admin_edit_locks_holder ON hv_admin_edit_locks(holder_user_id,expires_at);

-- Snapshots reversíveis são guardados apenas para operações cuja reversão é segura.
-- O audit_logs existente continua sendo o histórico append-only de todas as ações.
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
CREATE INDEX IF NOT EXISTS idx_hv_admin_change_sets_target ON hv_admin_change_sets(target_type,target_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hv_admin_change_sets_status ON hv_admin_change_sets(status,reversible,created_at DESC);


-- Registros de auditoria e snapshots não podem ser apagados nem reescritos pela aplicação.
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN SELECT RAISE(ABORT,'Registros de auditoria são imutáveis.'); END;
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN SELECT RAISE(ABORT,'Registros de auditoria não podem ser removidos.'); END;
CREATE TRIGGER IF NOT EXISTS trg_hv_admin_change_snapshot_immutable
BEFORE UPDATE OF id,actor_user_id,target_type,target_id,action,before_json,after_json,reversible,created_at ON hv_admin_change_sets
BEGIN SELECT RAISE(ABORT,'Snapshots administrativos são imutáveis.'); END;
CREATE TRIGGER IF NOT EXISTS trg_hv_admin_change_no_delete
BEFORE DELETE ON hv_admin_change_sets
BEGIN SELECT RAISE(ABORT,'Snapshots administrativos não podem ser removidos.'); END;
