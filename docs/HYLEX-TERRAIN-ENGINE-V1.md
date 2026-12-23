# Hylex Terrain Engine v1 — Heightfield e relevo geométrico

## Modelo físico

O gerador produz um heightfield por célula, acompanhado de métricas geomorfológicas. Todos os rasters novos usam a resolução do terreno e são serializados em Base64, um byte por célula:

- `elevation`: elevação normalizada.
- `slope`: inclinação local normalizada (0–255).
- `landform`: classe geomorfológica: 0 oceano; 1 planície; 2 colina/encosta; 3 planalto/terreno elevado; 4 montanha; 5 pico; 6 depressão/vale baixo.
- `erosion`: índice heurístico normalizado (0–255), combinando inclinação e acumulação de fluxo.
- `plateMap`, `plateBoundaries` e `uplift`: dados procedurais tectônicos usados na formação do relevo.

`terrainModel` identifica o conjunto como `heightfield-geomorphology-v1`. O payload físico permanece na versão 8 para compatibilidade.

## Renderização geométrica

A engine Three.js/WebGL amostra `elevation` na grade geográfica e desloca radialmente os vértices da esfera nos pontos de terra. A geometria atual usa uma esfera de 256×160 segmentos; o relevo afeta a silhueta e as normais da malha, não é apenas um símbolo ou bump map.

O mapa 2D também consome o raster para sombreado e textura progressiva. A textura cartográfica é visual; o raster físico continua sendo a fonte canônica da elevação.

## Limitações conhecidas

- Inclinação estimada na grade latitude/longitude; correção métrica por latitude e tratamento topológico polar podem ser refinados.
- Erosão é proxy visual/analítico, não transporte real de sedimentos.
- A taxonomia é inicial e não substitui feições vetoriais próprias de vales, escarpas, cânions e cadeias montanhosas.
- A malha 3D é fixa; tesselação adaptativa e LOD geométrico por distância não estão implementados.
- A inspeção visual final de costura, UV, polos, relevo e desempenho móvel fica na Etapa 12.
