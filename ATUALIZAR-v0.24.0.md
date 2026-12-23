# Atualização — Etapa 8 (v0.24.0)

Branch: `feat/etapa-8-climate-biomes-biomend`

## Alterações
- Biomas agora registram índices climáticos e topográficos amostrados no próprio polígono.
- Geração de biomas orientada por clima; validação idêntica no servidor e Worker.
- Simulação ecológica considera compatibilidade climática, umidade e sazonalidade.
- BioMend cria diagnósticos retomáveis em lotes de até 12 biomas.
- Recomendações ficam pendentes até aprovação do Mestre; a aplicação ajusta fertilidade e registra auditoria.
- Painel, progresso, retomada, aprovação e dispensa implementados.

## Migrations novas
- `0030_world_biome_climate_metrics.sql`
- `0031_world_biomend_jobs.sql`

Não execute agora. Todas as migrations devem ser aplicadas juntas na validação final.

## Migrations anteriores ainda pendentes
- `0029_world_generation_previews.sql` (Etapa 5).

## Validação
Sintaxe e helpers isolados inspecionados. A suíte Node, D1 real e inspeção visual ficam para a Etapa 10.
