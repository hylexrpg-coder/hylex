PRAGMA foreign_keys = ON;

-- Biblioteca de regras organizada por categorias navegáveis.
CREATE TABLE IF NOT EXISTS rules_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_rules_categories_order ON rules_categories(sort_order,name);

ALTER TABLE rules_pages ADD COLUMN category_id TEXT REFERENCES rules_categories(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_rules_pages_category_id ON rules_pages(category_id);

INSERT OR IGNORE INTO rules_categories(id,name,description,sort_order)
VALUES
 ('rules-cat-attributes','Atributos','Entenda os atributos, seus valores, limites e efeitos nas fichas.',10),
 ('rules-cat-cards','Cards','Regras de cards, fichas, coleção, aquisição e utilização.',20),
 ('rules-cat-combat','Combate','Turnos, ações, confrontos, condições e resolução de combates.',30),
 ('rules-cat-characters','Personagens','Criação, fichas, evolução, classes, raças e habilidades.',40),
 ('rules-cat-economy','Economia','Moedas, HAREX BANK, pagamentos, compras e transações.',50),
 ('rules-cat-items','Itens e inventário','Equipamentos, itens, recursos, uso e armazenamento.',60),
 ('rules-cat-missions','Missões e eventos','Participação, objetivos, recompensas e eventos.',70),
 ('rules-cat-crafting','Crafting','Receitas, ingredientes, fabricação e desbloqueios.',80),
 ('rules-cat-community','Comunidade','Organização, cargos, convivência e funcionamento do grupo.',90);

UPDATE rules_pages SET category='Geral' WHERE category IS NULL OR trim(category)='';
INSERT OR IGNORE INTO rules_categories(id,name,description,sort_order)
SELECT 'rules-cat-'||lower(hex(randomblob(8))),category,'',999 FROM rules_pages WHERE category IS NOT NULL AND trim(category)<>'';
UPDATE rules_pages SET category_id=(SELECT id FROM rules_categories c WHERE lower(c.name)=lower(rules_pages.category) LIMIT 1)
WHERE category_id IS NULL;
