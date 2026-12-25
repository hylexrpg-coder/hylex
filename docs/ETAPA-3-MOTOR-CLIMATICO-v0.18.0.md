# Etapa 3 — Motor Climático v2

## Objetivo
Evoluir o clima heurístico existente para um conjunto ambiental planetário mais rico, determinístico e coerente com latitude, altitude, oceanos, circulação atmosférica e relevo.

## Modelo de dados
Todos os rasters usam a resolução física selecionada pelo mundo (compact, standard ou vast). O envelope físico permanece v8 para não quebrar mapas persistidos anteriormente.

- temperature: média anual normalizada.
- seasonalTemperature: quatro blocos consecutivos de N bytes, na ordem primavera, verão, outono e inverno.
- seasonalAmplitude: diferença entre a estação mais quente e a mais fria.
- moisture e precipitation: umidade e precipitação normalizadas.
- windClimate: setores de vento, intensidade compactada e classe climática macro.
- oceanCurrentDirection / oceanCurrentStrength: direção codificada em 0–255 e intensidade em 0–255; células terrestres permanecem sem corrente.

## Cálculo
1. Latitude e insolação formam a base térmica.
2. Inclinação axial de 23,4° produz quatro fases; as fases de verão/inverno são invertidas entre hemisférios.
3. Circulação zonal em três cinturões transporta vapor e interage com o relevo.
4. Correntes oceânicas superficiais aproximadas derivam dos ventos dominantes e do desvio de Coriolis.
5. A componente meridional da corrente gera uma anomalia térmica limitada, propagada às áreas costeiras próximas com decaimento pela distância.
6. Precipitação combina umidade transportada, temperatura, elevação orográfica e convergência tectônica; a perda de vapor após a subida do relevo mantém uma sombra de chuva simplificada.

## Compatibilidade
O gerador no servidor e o Worker mantêm o mesmo corpo de função. O servidor exige os novos campos quando climateModel é planetary-climate-v2, mas continua aceitando envelopes antigos sem esses campos. Não há alteração de schema D1.

## Pendências
A renderização e os controles das novas camadas climáticas no Hylex Maps serão implementados na continuação da Etapa 3. As verificações numéricas e a execução integral da suíte também permanecem pendentes.