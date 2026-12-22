# Hylex Planetary Climate v1 — Etapa 3

## Objetivo

Produzir campos climáticos coerentes com a geografia física já gerada, para alimentar os próximos motores de biomas, povos e visualização.

## Modelo

- Insolação média varia com latitude.
- Inclinação axial padrão: 23,4° (parâmetro Earth-like nesta versão).
- Quatro fases sazonais; hemisférios apresentam fases opostas.
- Altitude reduz a temperatura.
- Proximidade oceânica modera a amplitude sazonal.
- Circulação zonal simplificada em três cinturões: alísios, ventos de oeste e ventos polares.
- Vapor é reposto sobre oceanos e reduzido sobre terra; elevação local aumenta condensação, aproximando o efeito de chuva orográfica e sombra de chuva.
- Precipitação, umidade e temperatura alimentam uma classe climática macro por célula.

## Campos físicos

Todos os rasters usam a mesma resolução do heightfield e são Base64.

- `temperature`: temperatura média anual normalizada (0–255).
- `moisture`: disponibilidade relativa de umidade (0–255).
- `precipitation`: precipitação relativa anual (0–255).
- `seasonalAmplitude`: amplitude sazonal anual normalizada (0–255). As quatro fases são reconstruídas a partir da média anual, amplitude e hemisfério; não são armazenadas como quatro rasters independentes.
- `windClimate`: byte compactado. Bits 7–6: setor/direção predominante; bits 5–3: intensidade aproximada (0–7); bits 2–0: classe climática (0 oceano, 1 tropical, 2 árido, 3 temperado, 4 continental, 5 polar, 6 alpino).
- `climateModel`: `planetary-climate-v1`.
- `climateParameters`: registra inclinação, número de fases e famílias de modelos usadas.

## Compatibilidade

O envelope físico permanece na versão 8. Os novos campos são opcionais na validação para que mapas físicos já salvos continuem legíveis. Novas gerações usam metadados `HYLEX-WORLD-ENGINE-9`. Nenhuma migração D1 é necessária.

## Limitações conhecidas

- É um modelo procedural heurístico, não um modelo meteorológico de circulação geral.
- A inclinação axial é fixa em 23,4° nesta versão; parâmetros planetários configuráveis ficam para uma etapa posterior.
- A circulação é zonal e simplificada; não resolve células atmosféricas completas, rotação planetária, topografia de ventos em 3D nem correntes oceânicas.
- A sombra de chuva é aproximada por um percurso de umidade predominante, não por simulação atmosférica volumétrica.
- As seis classes são macrozonas para orientar os biomas; não equivalem a uma classificação Köppen-Geiger completa.
- A temperatura é normalizada, não expressa ainda em graus Celsius.
