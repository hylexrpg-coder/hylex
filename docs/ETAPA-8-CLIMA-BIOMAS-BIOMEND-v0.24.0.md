# Etapa 8 — Clima, Biomas, Ecossistemas e BioMend

**Versão:** v0.24.0  
**Estado:** implementação concluída; validação integrada e visual reservada à Etapa 10.  
**Branch:** `feat/etapa-8-climate-biomes-biomend`

## 1. Clima e classificação ambiental
- Reutiliza o motor climático v2 já existente, com rasters de temperatura, precipitação, umidade, elevação, declive e sazonalidade.
- Amostra os rasters de forma determinística dentro dos polígonos dos biomas.
- Registra classe climática inspirada em Köppen, temperatura relativa, precipitação relativa, umidade, altitude, declive, sazonalidade e heterogeneidade ambiental.
- Os códigos climáticos são classes normalizadas do mundo fictício; não representam °C, milímetros de chuva nem observações meteorológicas reais.
- Mapas aninhados procuram os rasters no ancestral que contém os dados físicos.
- O gerador de biomas em mapas existentes usa as condições ambientais amostradas, e não apenas latitude.
- Servidor e Worker compartilham o mesmo helper e validam as métricas recebidas antes de salvar uma geração.
- Os cartões dos biomas exibem as métricas para Mestres, respeitando visibilidade pública, oculta e secreta.

## 2. Ecossistemas
- A simulação populacional considera fertilidade, alimento, estoque de recursos, compatibilidade climática do bioma, umidade e sazonalidade.
- O comportamento migratório recebe tolerância sazonal maior que perfis passivos ou não migratórios.
- Compatibilidade entre espécie e bioma afeta o índice de habitat, crescimento e declínio.
- Consultas de recursos e economia são agregadas por território antes de processar os perfis; gravações são enviadas em lotes D1 de até 80 statements.

## 3. BioMend
- Painel exclusivo do Mestre para iniciar diagnósticos ecológicos, acompanhar progresso e retomar o próximo lote.
- Cada chamada processa até 12 biomas, salva o cursor e o progresso no banco e pode ser retomada depois de recarregar a página.
- Apenas um diagnóstico ativo por mapa; resultados são idempotentes por bioma e trabalho.
- Analisa compatibilidade climática, fertilidade, disponibilidade de recursos, biodiversidade registrada e perfis populacionais em declínio.
- Classifica cada bioma como estável, monitorar, estressado ou crítico.
- Gera recomendações de restauração e uma proposta de fertilidade.
- Nenhuma alteração ecológica é aplicada automaticamente. O Mestre pode aprovar ou dispensar cada recomendação.
- Ao aprovar, o sistema aplica somente o ajuste de fertilidade proposto e registra a ação nas notas do Mestre e na auditoria. Não cria espécies nem altera automaticamente populações, clima ou estoques de recursos.

## 4. Persistência
Migrations novas:
- `0030_world_biome_climate_metrics.sql`
- `0031_world_biomend_jobs.sql`

A migration 0030 acrescenta métricas a `world_map_biomes`. A migration 0031 cria trabalhos e resultados retomáveis do BioMend. IDs e dados anteriores dos biomas são preservados.

## 5. Validação
- Sintaxe do servidor, aplicativo, Worker e testes inspecionada.
- Amostragem climática e seleção de biomas exercitadas isoladamente com dados sintéticos.
- Compatibilidade climática e cálculo de saúde do BioMend exercitados isoladamente.
- SQL de inserção de biomas conferido: 33 colunas, 33 placeholders e 33 argumentos.
- Testes Node completos, D1 real, API integrada e inspeção visual não foram executados; ficam para a Etapa 10.

## Estado do roadmap
A Etapa 8 está tecnicamente implementada. A Etapa 9 (raças e civilizações) continua separada e não foi iniciada nesta branch.
