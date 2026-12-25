# Hylex Planetary Climate v2 — Etapas 3 e 8

## Estado implementado

O gerador físico atual produz o modelo `planetary-climate-v2` no mesmo heightfield do terreno. A resolução segue a densidade do mundo: compact (128×64), standard (192×96) e vast (256×128).

## Entradas e fatores

- Latitude e insolação zonal, incluindo polos.
- Inclinação axial Earth-like fixa em 23,4°.
- Quatro fases sazonais e inversão entre hemisférios.
- Altitude e continentalidade.
- Influência moderadora do oceano e efeito térmico aproximado das correntes costeiras.
- Circulação zonal simplificada em três cinturões, transporte de vapor e ventos predominantes.
- Elevação local, condensação orográfica e sombra de chuva aproximada.
- Umidade e precipitação como campos distintos.

## Campos físicos persistidos

Todos os campos raster usam Base64 e a mesma grade física, exceto `seasonalTemperature`, que contém quatro planos consecutivos.

- `temperature`: média anual normalizada (0–255).
- `seasonalTemperature`: quatro planos de um byte por célula, na ordem primavera, verão, outono e inverno.
- `seasonalAmplitude`: diferença normalizada entre a maior e a menor temperatura sazonal.
- `moisture`: disponibilidade relativa de umidade.
- `precipitation`: precipitação relativa anual.
- `windClimate`: setor/direção predominante, intensidade compactada e classe climática macro.
- `oceanCurrentDirection`: direção superficial codificada.
- `oceanCurrentStrength`: intensidade relativa das correntes superficiais.
- `climateModel`: `planetary-climate-v2`.
- `climateParameters`: inclinação, ordem das estações, convenções de hemisfério e identificadores dos modelos.

O envelope físico permanece na versão 8. Os campos v2 são validados no servidor e no Worker, preservando compatibilidade com rasters antigos sem esses campos.

## Visualização

O Hylex Maps oferece camadas para temperatura média, primavera, verão, outono, inverno, precipitação, umidade, circulação dos ventos e correntes oceânicas. A legenda muda conforme a camada selecionada. Os rasters sazonais e de correntes são consumidos pelo renderizador 2D e pelo overlay do globo Three.js quando os campos estão presentes.

## Métricas de bioma

`worldClimateMetricsForPolygon` amostra deterministicamente o raster dentro do polígono e retorna classe climática, média térmica normalizada, precipitação, umidade, altitude, declividade, variabilidade sazonal e índice de transição. Esses valores são índices relativos 0–100; não são graus Celsius nem milímetros.

## Limitações conhecidas

- Modelo procedural heurístico; não é um modelo meteorológico de circulação geral.
- Inclinação axial fixa em 23,4° nesta versão.
- Circulação atmosférica simplificada e predominantemente zonal; não simula células atmosféricas volumétricas nem topografia de ventos 3D.
- Correntes oceânicas superficiais são aproximações derivadas dos cinturões de vento e do efeito de Coriolis; não são uma simulação hidrodinâmica.
- Transporte de umidade, chuva orográfica e sombra de chuva são proxies por percurso predominante, não simulação atmosférica volumétrica.
- Métricas de bioma são normalizadas e classificatórias; não representam observações meteorológicas reais.
- A inspeção visual final das camadas e legendas permanece reservada à Etapa 12.
