-- v0.1.8: racial identity metadata for Scene characters.
-- Apply once in the Cloudflare D1 Console.
ALTER TABLE scene_characters ADD COLUMN sub_race TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_characters ADD COLUMN race_type TEXT NOT NULL DEFAULT 'Puro' CHECK (race_type IN ('Puro','Híbrido','Artificial','Alterado'));
ALTER TABLE scene_characters ADD COLUMN power_category TEXT NOT NULL DEFAULT 'F-' CHECK (power_category IN ('F-','F','F+','E-','E','E+','D-','D','D+','C-','C','C+','B-','B','B+','A-','A','A+','S-','S','S+','SS-','SS','SS+','SSS-','SSS','SSS+','X','HX'));
