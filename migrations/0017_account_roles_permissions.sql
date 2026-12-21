PRAGMA foreign_keys = ON;

-- Cadastro central de cargos. Os vínculos pertencem à conta de usuário;
-- remuneração é apenas uma configuração opcional do cargo.
CREATE TABLE IF NOT EXISTS hv_roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK(category IN ('administrative','hierarchical','functional')),
  mode_scope TEXT NOT NULL DEFAULT 'both' CHECK(mode_scope IN ('scene','card','both')),
  organization_key TEXT NOT NULL DEFAULT 'shared',
  hierarchy_order INTEGER NOT NULL DEFAULT 999,
  display_section TEXT NOT NULL DEFAULT 'Membros',
  is_functional INTEGER NOT NULL DEFAULT 0 CHECK(is_functional IN (0,1)),
  daily_salary INTEGER NOT NULL DEFAULT 0 CHECK(daily_salary>=0),
  stack_salary INTEGER NOT NULL DEFAULT 0 CHECK(stack_salary IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_hv_roles_scope_order ON hv_roles(active,mode_scope,hierarchy_order,name);
CREATE INDEX IF NOT EXISTS idx_hv_roles_name ON hv_roles(name COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS hv_user_roles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES hv_roles(id) ON DELETE RESTRICT,
  mode TEXT NOT NULL DEFAULT 'shared' CHECK(mode IN ('scene','card','shared')),
  organization_key TEXT NOT NULL DEFAULT 'shared',
  granted_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id,role_id,mode,organization_key)
);
CREATE INDEX IF NOT EXISTS idx_hv_user_roles_user ON hv_user_roles(user_id,mode,organization_key);
CREATE INDEX IF NOT EXISTS idx_hv_user_roles_role ON hv_user_roles(role_id);

CREATE TABLE IF NOT EXISTS hv_role_permissions (
  id TEXT PRIMARY KEY,
  role_id TEXT NOT NULL REFERENCES hv_roles(id) ON DELETE CASCADE,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  mode_scope TEXT NOT NULL DEFAULT 'both' CHECK(mode_scope IN ('scene','card','both')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(role_id,module,action,mode_scope)
);
CREATE INDEX IF NOT EXISTS idx_hv_role_permissions_lookup ON hv_role_permissions(module,action,mode_scope,role_id);

-- Migra os cargos remunerados já existentes sem apagar nenhum vínculo financeiro.
INSERT OR IGNORE INTO hv_roles
  (id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional,daily_salary,stack_salary,active)
SELECT id,name,'Migrado do cadastro antigo de cargos remunerados. Revise categoria, modalidade e permissões.',
  CASE WHEN lower(name) IN ('ficheiro','gedo','organizador de eventos') THEN 'functional' ELSE 'hierarchical' END,
  CASE WHEN lower(name)='gedo' THEN 'card' ELSE 'both' END,
  CASE WHEN lower(name)='gedo' THEN 'card' ELSE 'shared' END,
  hierarchy_order,section_name,CASE WHEN lower(name) IN ('ficheiro','gedo','organizador de eventos') THEN 1 ELSE 0 END,
  CASE WHEN lower(name) IN ('ficheiro','gedo','organizador de eventos') THEN 0 ELSE daily_salary END,stack_salary,active
FROM harex_pay_roles;
INSERT OR IGNORE INTO hv_user_roles(id,user_id,role_id,mode,organization_key,granted_by,created_at)
SELECT 'migrated-'||ur.id,ur.user_id,ur.role_id,
  CASE WHEN lower(r.name) IN ('ficheiro','organizador de eventos') OR lower(r.name) LIKE '%conselheiro%' THEN 'shared' ELSE 'card' END,
  CASE WHEN lower(r.name) IN ('ficheiro','organizador de eventos') OR lower(r.name) LIKE '%conselheiro%' THEN 'shared' ELSE 'card' END,ur.granted_by,ur.created_at
FROM harex_user_pay_roles ur JOIN hv_roles r ON r.id=ur.role_id;

-- Cargos padrão são criados somente quando não existe um cargo legado com o mesmo nome.
-- Isso preserva IDs e vínculos antigos sem criar cargos duplicados na migração.
INSERT OR IGNORE INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional)
SELECT 'role-ficheiro','Ficheiro','Produz e administra fichas conforme permissões concedidas.','functional','both','shared',900,'Funções',1
WHERE NOT EXISTS(SELECT 1 FROM hv_roles WHERE lower(name)='ficheiro');
INSERT OR IGNORE INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional)
SELECT 'role-gedo','Gedo','Produz e entrega Cards. Exclusivo do modo Card.','functional','card','card',901,'Funções',1
WHERE NOT EXISTS(SELECT 1 FROM hv_roles WHERE lower(name)='gedo');
INSERT OR IGNORE INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional)
SELECT 'role-organizador-eventos','Organizador de Eventos','Administra eventos e agenda.','functional','both','shared',902,'Funções',1
WHERE NOT EXISTS(SELECT 1 FROM hv_roles WHERE lower(name)='organizador de eventos');
INSERT OR IGNORE INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional)
SELECT 'role-conselheiro','Conselheiro','Cargo hierárquico com gestão da biblioteca de regras.','hierarchical','both','shared',300,'Conselho',0
WHERE NOT EXISTS(SELECT 1 FROM hv_roles WHERE lower(name)='conselheiro');
INSERT OR IGNORE INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional)
SELECT 'role-lider','Líder','Liderança da organização do RPG.','hierarchical','both','shared',100,'Liderança',0
WHERE NOT EXISTS(SELECT 1 FROM hv_roles WHERE lower(name)='líder');
INSERT OR IGNORE INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional)
SELECT 'role-vice-lider','Vice-líder','Vice-liderança da organização do RPG.','hierarchical','both','shared',200,'Liderança',0
WHERE NOT EXISTS(SELECT 1 FROM hv_roles WHERE lower(name)='vice-líder');
INSERT OR IGNORE INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional)
SELECT 'role-lider-time','Líder de time','Liderança de uma equipe dentro da modalidade correspondente.','hierarchical','both','separate',400,'Times',0
WHERE NOT EXISTS(SELECT 1 FROM hv_roles WHERE lower(name)='líder de time');

-- O Conselheiro recebe somente a permissão explicitamente prevista: biblioteca de regras.
INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope)
SELECT 'perm-conselheiro-rules-'||id,id,'rules','manage','both' FROM hv_roles WHERE lower(name) LIKE '%conselheiro%' OR lower(name) LIKE '%conselho%';

-- Conselheiros já cadastrados no antigo cadastro de folha também recebem a permissão
-- da biblioteca, sem conceder qualquer privilégio administrativo global.
INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope)
SELECT 'perm-rules-'||id,id,'rules','manage','both' FROM hv_roles
WHERE lower(name) LIKE '%conselheiro%' OR lower(name) LIKE '%conselho%';

INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope)
SELECT 'perm-ficheiro-card-skills-'||id,id,'card_skills','manage','card' FROM hv_roles WHERE lower(name)='ficheiro';
INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope)
SELECT 'perm-event-organizer-events-'||id,id,'events','manage','both' FROM hv_roles WHERE lower(name)='organizador de eventos';
