-- v0.3.0: árvores de habilidades do Modo Card.
-- Cada árvore representa uma categoria/linha de progressão independente.
CREATE TABLE IF NOT EXISTS card_skill_trees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  direction TEXT NOT NULL DEFAULT 'down' CHECK(direction IN ('down','up','left','right')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS card_skill_tree_nodes (
  tree_id TEXT NOT NULL REFERENCES card_skill_trees(id) ON DELETE CASCADE,
  skill_sheet_id TEXT NOT NULL REFERENCES card_skill_sheets(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  position_x REAL,
  position_y REAL,
  PRIMARY KEY(tree_id, skill_sheet_id)
);
CREATE INDEX IF NOT EXISTS idx_card_skill_tree_nodes_order
  ON card_skill_tree_nodes(tree_id, sort_order);

CREATE TABLE IF NOT EXISTS card_skill_tree_edges (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES card_skill_trees(id) ON DELETE CASCADE,
  parent_skill_id TEXT NOT NULL,
  child_skill_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(tree_id,parent_skill_id) REFERENCES card_skill_tree_nodes(tree_id,skill_sheet_id) ON DELETE CASCADE,
  FOREIGN KEY(tree_id,child_skill_id) REFERENCES card_skill_tree_nodes(tree_id,skill_sheet_id) ON DELETE CASCADE,
  CHECK(parent_skill_id <> child_skill_id),
  UNIQUE(tree_id,parent_skill_id,child_skill_id)
);
CREATE INDEX IF NOT EXISTS idx_card_skill_tree_edges_tree
  ON card_skill_tree_edges(tree_id,parent_skill_id,child_skill_id);
