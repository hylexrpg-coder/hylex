-- v0.1.9: public Scene profiles, per-item visibility, race/sub-race catalogue,
-- richer item/pet records, Card swap history and purchase-value tracking.

ALTER TABLE scene_characters ADD COLUMN approximate_age TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_characters ADD COLUMN appearance TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_characters ADD COLUMN fame TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_characters ADD COLUMN preferred_fighting_style TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_characters ADD COLUMN profile_visibility TEXT NOT NULL DEFAULT 'private' CHECK (profile_visibility IN ('private','public'));
ALTER TABLE scene_characters ADD COLUMN show_attributes_public INTEGER NOT NULL DEFAULT 0 CHECK (show_attributes_public IN (0,1));
ALTER TABLE scene_characters ADD COLUMN show_abilities_public INTEGER NOT NULL DEFAULT 0 CHECK (show_abilities_public IN (0,1));
ALTER TABLE scene_characters ADD COLUMN show_pets_public INTEGER NOT NULL DEFAULT 0 CHECK (show_pets_public IN (0,1));
ALTER TABLE scene_characters ADD COLUMN inventory_visibility TEXT NOT NULL DEFAULT 'hidden' CHECK (inventory_visibility IN ('hidden','all','selected'));
ALTER TABLE scene_characters ADD COLUMN world_known_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE scene_characters ADD COLUMN world_known_updated_at TEXT;
ALTER TABLE scene_characters ADD COLUMN world_known_next_at TEXT;
UPDATE scene_characters SET world_known_next_at=datetime(created_at,'+90 days') WHERE world_known_next_at IS NULL;

ALTER TABLE scene_inventory ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1));
ALTER TABLE scene_character_abilities ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1));
ALTER TABLE character_pets ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1));

ALTER TABLE scene_items ADD COLUMN image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_items ADD COLUMN rarity TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_items ADD COLUMN effects_text TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_items ADD COLUMN restrictions_text TEXT NOT NULL DEFAULT '';
ALTER TABLE pets ADD COLUMN image_url TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS pet_abilities (
  id TEXT PRIMARY KEY,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Habilidade',
  description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_pet_abilities_pet ON pet_abilities(pet_id,created_at DESC);

ALTER TABLE card_ownership ADD COLUMN purchase_price INTEGER NOT NULL DEFAULT 0 CHECK (purchase_price >= 0);
ALTER TABLE card_ownership ADD COLUMN refunded_at TEXT;
ALTER TABLE card_ownership ADD COLUMN refund_amount INTEGER NOT NULL DEFAULT 0 CHECK (refund_amount >= 0);

CREATE TABLE IF NOT EXISTS card_switch_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_card_id TEXT REFERENCES card_catalog(id) ON DELETE SET NULL,
  to_card_id TEXT NOT NULL REFERENCES card_catalog(id) ON DELETE RESTRICT,
  last_switch_at TEXT,
  next_free_switch_at TEXT,
  refund_amount INTEGER NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
  penalty_applied INTEGER NOT NULL DEFAULT 0 CHECK (penalty_applied IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_switch_user ON card_switch_history(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS race_subraces (
  id TEXT PRIMARY KEY,
  race TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(race,name)
);
CREATE INDEX IF NOT EXISTS idx_race_subraces_race ON race_subraces(race,is_active,sort_order,name);

INSERT OR IGNORE INTO race_subraces (id,race,name,description,sort_order) VALUES
('sr-elf-high','Elfo','Alto Elfo','Linhagem élfica associada a tradições antigas, estudo e afinidade mágica.',1),
('sr-elf-forest','Elfo','Elfo da Floresta','Linhagem adaptada a ambientes naturais, com sentidos atentos e ligação com a vida selvagem.',2),
('sr-elf-lunar','Elfo','Elfo Lunar','Linhagem tradicionalmente associada à noite, observação e artes arcanas.',3),
('sr-dark-elf-drow','Elfo Negro','Drow','Linhagem subterrânea de cultura e características próprias.',1),
('sr-dark-elf-deep','Elfo Negro','Elfo Subterrâneo','Linhagem adaptada à vida em regiões profundas e de pouca luminosidade.',2),
('sr-dark-elf-night','Elfo Negro','Elfo Noturno','Linhagem associada à discrição, visão em ambientes escuros e hábitos noturnos.',3),
('sr-giant-stone','Gigante','Gigante da Pedra','Linhagem de constituição robusta, tradicionalmente ligada a regiões rochosas.',1),
('sr-giant-ice','Gigante','Gigante do Gelo','Linhagem adaptada a ambientes frios.',2),
('sr-giant-fire','Gigante','Gigante do Fogo','Linhagem associada a regiões vulcânicas e calor intenso.',3),
('sr-giant-storm','Gigante','Gigante da Tempestade','Linhagem associada a grandes altitudes e fenômenos atmosféricos.',4),
('sr-beast-canine','Fera','Canídeo','Grupo de linhagens com características de cães, lobos e outros canídeos.',1),
('sr-beast-feline','Fera','Felino','Grupo de linhagens com características de gatos, grandes felinos e espécies relacionadas.',2),
('sr-beast-fox','Fera','Raposa','Linhagem de características vulpinas.',3),
('sr-beast-ursine','Fera','Ursino','Grupo de linhagens com características de ursos.',4),
('sr-beast-avian','Fera','Aviário','Grupo de linhagens com características de aves.',5),
('sr-beast-reptile','Fera','Reptiliano','Grupo de linhagens com características de répteis.',6),
('sr-beast-aquatic','Fera','Aquático','Grupo de linhagens com características de animais aquáticos.',7),
('sr-beast-other','Fera','Outro Animal','Linhagem baseada em qualquer outra espécie animal.',8),
('sr-insect-arachnid','Inseto','Aracnídeo','Grupo que inclui aranhas, escorpiões, ácaros e espécies relacionadas.',1),
('sr-insect-beetle','Inseto','Coleóptero','Linhagem inspirada em besouros e outros coleópteros.',2),
('sr-insect-ant','Inseto','Formiga','Linhagem inspirada em formigas e insetos sociais relacionados.',3),
('sr-insect-mantis','Inseto','Louva-a-Deus','Linhagem inspirada em mantídeos.',4),
('sr-insect-lepidoptera','Inseto','Lepidóptero','Grupo que inclui borboletas e mariposas.',5),
('sr-insect-scorpion','Inseto','Escorpião','Linhagem inspirada em escorpiões.',6),
('sr-insect-other','Inseto','Outro Artrópode','Linhagem baseada em outro inseto ou artrópode.',7),
('sr-human-common','Humano','Humano Comum','Linhagem humana sem uma variante específica registrada.',1),
('sr-human-lineage','Humano','Linhagem Humana','Uma linhagem humana própria, descrita pelo Mestre.',2),
('sr-dwarf-mountain','Anão','Anão da Montanha','Linhagem de tradição montanhosa e constituição robusta.',1),
('sr-dwarf-hill','Anão','Anão das Colinas','Linhagem tradicionalmente ligada a regiões de colinas e vales.',2),
('sr-dwarf-underground','Anão','Anão Subterrâneo','Linhagem adaptada a ambientes subterrâneos.',3),
('sr-construct-golem','Construto','Golem','Ser artificial formado por matéria e animação mágica.',1),
('sr-construct-automaton','Construto','Autômato','Ser artificial mecânico com funções programadas ou consciência própria.',2),
('sr-construct-android','Construto','Android','Construto de aparência humanoide e estrutura tecnológica.',3),
('sr-construct-homunculus','Construto','Homúnculo','Ser artificial criado por processos alquímicos ou mágicos.',4),
('sr-spirit-elemental','Espírito','Elemental','Existência espiritual associada a uma força ou elemento natural.',1),
('sr-spirit-natural','Espírito','Natural','Espírito ligado a ambientes e fenômenos naturais.',2),
('sr-spirit-ancestral','Espírito','Ancestral','Existência espiritual associada a uma linhagem ou memória ancestral.',3),
('sr-spirit-guardian','Espírito','Guardião','Espírito cuja natureza está ligada à proteção de um local, ser ou conceito.',4),
('sr-super-celestial','Sobrenatural','Celestial','Linhagem de natureza celestial.',1),
('sr-super-demonic','Sobrenatural','Demoníaco','Linhagem de natureza demoníaca.',2),
('sr-super-angel','Sobrenatural','Anjo','Linhagem angelical de origem sobrenatural.',3),
('sr-super-demon','Sobrenatural','Demônio','Linhagem demoníaca de origem sobrenatural.',4),
('sr-mythic-dragon','Mítico','Dragão','Linhagem de criatura dracônica.',1),
('sr-mythic-phoenix','Mítico','Fênix','Linhagem de criatura lendária associada à renovação e ao fogo.',2),
('sr-mythic-kitsune','Mítico','Kitsune','Linhagem de raposa mística de tradição lendária.',3),
('sr-mythic-hydra','Mítico','Hidra','Linhagem de criatura lendária de múltiplas cabeças.',4),
('sr-mythic-griffin','Mítico','Grifo','Linhagem de criatura lendária com características de felino e ave.',5),
('sr-mythic-chimera','Mítico','Quimera','Linhagem de criatura mítica com composição de diferentes seres.',6),
('sr-mythic-other','Mítico','Outra Criatura Mítica','Qualquer outra linhagem mitológica cadastrada pelo Mestre.',7);
