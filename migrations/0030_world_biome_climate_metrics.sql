-- HYLEX MAPS — ETAPA 8 / CLIMA, BIOMAS E BIO MEND
-- Métricas ambientais amostradas a partir dos rasters climáticos e topográficos v2.
ALTER TABLE world_map_biomes ADD COLUMN climate_class TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE world_map_biomes ADD COLUMN mean_temperature REAL;
ALTER TABLE world_map_biomes ADD COLUMN annual_precipitation REAL;
ALTER TABLE world_map_biomes ADD COLUMN moisture_index REAL;
ALTER TABLE world_map_biomes ADD COLUMN altitude_index REAL;
ALTER TABLE world_map_biomes ADD COLUMN seasonal_variability REAL;
ALTER TABLE world_map_biomes ADD COLUMN transition_index INTEGER NOT NULL DEFAULT 0 CHECK(transition_index BETWEEN 0 AND 100);

CREATE INDEX IF NOT EXISTS idx_world_biomes_climate_class ON world_map_biomes(map_id,climate_class);
ALTER TABLE world_map_biomes ADD COLUMN slope_index REAL;
