# Atualização — Etapa 8 (v0.23.0, parcial)

Branch: `feat/etapa-8-climate-biomes-biomend`

## Arquivos
- `src/index.js`: amostragem climática por polígono, classificação e geração de biomas orientada pelo ambiente.
- `public/world-generator.worker.js`: mesmo helper climático do servidor.
- `public/app.js`: métricas ambientais nos cartões dos biomas e cache do Worker.
- `migrations/0030_world_biome_climate_metrics.sql`: novas colunas de métricas.
- `tests/world-climate-biome-metrics.test.cjs`: contrato de amostragem e classificação.

## Migration nova
`0030_world_biome_climate_metrics.sql`

Não execute agora; todas as migrations continuam reservadas para a validação final do roadmap.

## Continuação
BioMend e o processamento ecológico retomável ainda precisam ser implementados antes de declarar a Etapa 8 concluída.
