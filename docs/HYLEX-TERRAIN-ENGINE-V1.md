# Hylex Terrain Engine v1 — Etapa 2

## Objetivo

Adicionar informação geomorfológica por célula ao heightfield físico já produzido pelo World Engine, preservando compatibilidade com mapas existentes.

## Rasters

Todos os rasters novos usam a mesma resolução do heightfield e são serializados em Base64, um byte por célula:

- `slope`: inclinação local normalizada (0–255), derivada das diferenças de elevação entre vizinhos.
- `landform`: classe de forma do terreno. `0` oceano; `1` planície; `2` colina/encosta; `3` planalto/terreno elevado; `4` montanha; `5` pico; `6` depressão/vale baixo.
- `erosion`: índice heurístico normalizado (0–255), combinando inclinação e acumulação de fluxo.

`terrainModel` identifica o conjunto como `heightfield-geomorphology-v1`. `stats` registra `terrainCells`, `landformClasses` e `erosionModel`.

## Compatibilidade

A versão do payload físico continua em `8`. Os campos `slope`, `landform` e `erosion` são opcionais na validação para que mapas físicos v8 já salvos continuem válidos. Novas gerações incluem os três. Não há alteração de schema nem migração D1.

## Limitações conhecidas

- A inclinação é estimada na grade latitude/longitude; a correção métrica por latitude e o tratamento topológico polar serão refinados.
- O índice de erosão é um proxy visual/analítico, não transporte real de sedimentos.
- As classes são uma primeira taxonomia geomorfológica; não substituem futuras feições vetoriais de vales, escarpas, cânions, planaltos e cadeias montanhosas.
- Esta etapa prepara os dados para deslocamento de vértices, mas não implementa ainda a malha esférica 3D, tesselação adaptativa ou LOD.
