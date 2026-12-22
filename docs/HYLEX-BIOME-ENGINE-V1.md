# HYLEX BIOME ENGINE v1 — Etapa 4

## Objetivo

Converter o clima e o relevo em ecossistemas espacialmente coerentes, mantendo a resolução física do mundo. Clima e bioma são conceitos diferentes: a zona climática descreve condições atmosféricas amplas; o bioma descreve o ecossistema que emerge dessas condições e da geografia local.

## Entradas por célula

- Temperatura média anual (`temperature`).
- Umidade (`moisture`) e precipitação (`precipitation`).
- Altitude (`elevation`) e inclinação (`slope`).
- Forma do relevo (`landform`).
- Amplitude sazonal (`seasonalAmplitude`).
- Zona climática compactada (`windClimate`, bits inferiores).
- Variação determinística de baixa amplitude, derivada da semente, para evitar fronteiras excessivamente artificiais.

## Classes

| Código | Classe | Família |
|---:|---|---|
| 0 | Oceano | Aquático |
| 1 | Floresta tropical úmida | Natural |
| 2 | Floresta tropical sazonal | Natural |
| 3 | Floresta temperada úmida | Natural |
| 4 | Floresta temperada caducifólia | Natural |
| 5 | Floresta de coníferas | Natural |
| 6 | Floresta boreal | Natural |
| 7 | Tundra | Natural |
| 8 | Deserto polar | Natural |
| 9 | Deserto quente | Natural |
| 10 | Deserto frio | Natural |
| 11 | Savana | Natural |
| 12 | Campos tropicais | Natural |
| 13 | Pradaria temperada | Natural |
| 14 | Estepe | Natural |
| 15 | Vegetação arbustiva | Natural |
| 16 | Áreas úmidas | Natural |
| 17 | Manguezal | Natural |
| 18 | Pradaria alpina | Natural |
| 19 | Rocha alpina | Extremo |
| 20 | Terreno vulcânico estéril | Extremo |

## Saída e persistência

- `physical.biomeModel`: `climate-relief-biome-v1`.
- `physical.biomeRaster`: Base64 de um byte por célula, mesma largura/altura do heightfield.
- `physical.biomePatches`: até 180 manchas contíguas com código, chave, nome, família, cor, centro, área em células e polígono.
- `physical.biomeStats`: distribuição de classes, total de células terrestres e manchas.
- `physical.stats.biomePatches` e `physical.stats.biomeClasses`: totais para diagnóstico.

Manchas pequenas (até 256 células) preservam o contorno real da malha. Componentes maiores usam um envelope retangular generalizado para controlar o custo e o tamanho do payload; o raster continua sendo a representação precisa da distribuição.

## Integração com biomas de conteúdo

Os biomas macro e territoriais consultam a distribuição do raster dentro de seus polígonos. Os presets de conteúdo continuam carregando flora, fauna, recursos, perigo, fertilidade e visibilidade. As opções fantásticas/místicas existentes são preservadas; uma arquitetura de overlays mágicos independentes ainda não faz parte desta etapa.

## Compatibilidade

O envelope físico permanece na versão 8. Os novos campos são opcionais e validados quando presentes. Mapas antigos sem `biomeRaster` continuam aceitos. Novas gerações usam `HYLEX-WORLD-ENGINE-10`. Nenhuma migration D1 é necessária.

## Limitações

A classificação é heurística e determinística; não simula sucessão ecológica, competição entre espécies, incêndios, migração de fauna ou ciclos de nutrientes. A visualização por cores/camadas no Hylex Maps deve consumir `biomeRaster` ou `biomePatches` numa etapa cartográfica dedicada.
