# Etapa 8 — Clima, Biomas, Ecossistemas e BioMend

**Versão parcial:** v0.23.0  
**Estado:** em andamento — primeira parte climática e de biomas implementada.  
**Branch:** `feat/etapa-8-climate-biomes-biomend`

## Base preservada
O motor climático v2 já existente continua responsável pelos rasters de temperatura, precipitação, umidade, elevação, vento, sazonalidade e correntes oceânicas. Esta etapa não substitui esse motor; passa a consumir seus dados nos biomas e nas próximas rotinas ecológicas.

## Implementado nesta execução
- Amostragem determinística dos rasters climáticos e topográficos dentro do polígono de cada bioma.
- Classificação climática inspirada em Köppen, adaptada aos índices normalizados do gerador fictício. Os códigos (Af, Aw, BWh, Cfa, Dfb, ET, H etc.) são classes relativas do modelo, não medições meteorológicas reais nem valores em °C/mm.
- Métricas armazenadas por bioma: classe climática, índice de temperatura, precipitação, umidade, altitude, declive, sazonalidade e heterogeneidade ambiental.
- Geração de biomas em mapas já existentes passa a escolher presets a partir das condições ambientais amostradas, em vez de depender somente da latitude.
- A geração planetária no servidor e no Worker mantém o mesmo helper de amostragem para preservar paridade.
- Mapas de continentes/submapas procuram os rasters no ancestral que contém os dados físicos, respeitando a hierarquia do atlas.
- Cartões de biomas exibem as métricas ambientais para Mestres; as regras de visibilidade continuam filtrando conteúdo oculto.
- Teste de contrato para amostragem determinística, classes climáticas, escolha de bioma e paridade servidor/Worker.

## Persistência
Migration nova: `0030_world_biome_climate_metrics.sql`.

Ela adiciona métricas climáticas à tabela já existente `world_map_biomes`; não recria biomas nem altera IDs ou vínculos.

## Ainda pendente dentro da Etapa 8
- BioMend: diagnóstico, propostas de restauração ecológica e aplicação aprovada pelo Mestre.
- Processamento ecológico retomável em lotes curtos, com progresso persistido.
- Integração mais profunda entre clima, disponibilidade hídrica, fertilidade, recursos e tendências populacionais.
- Verificação integrada e visual na Etapa 10.

BioMend permanece dentro da Etapa 8; esta entrega parcial não declara a etapa concluída.
