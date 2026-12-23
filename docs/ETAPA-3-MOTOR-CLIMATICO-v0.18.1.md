# Etapa 3 — Integração das camadas climáticas

## Camadas disponíveis
- Temperatura média anual.
- Temperatura sazonal: primavera, verão, outono e inverno.
- Precipitação.
- Umidade.
- Ventos dominantes.
- Correntes oceânicas.

## Renderização
- O mapa 2D utiliza um raster transparente redimensionado para o espaço cartográfico.
- O globo WebGL desenha o raster na textura de overlay independente, sem reconstruir a geometria do planeta.
- O globo D3 de fallback projeta células climáticas sobre a esfera e limita a renderização ao hemisfério visível.
- Os rasters convertidos em Canvas são armazenados em cache por camada, evitando reconstrução a cada quadro.
- O seletor fica desabilitado quando o mapa não declara o modelo climático v2.
- Uma legenda contextual explica a escala e como interpretar direção/intensidade.

## Compatibilidade
O decoder aceita mapas físicos v7/v8. Os campos climáticos adicionais são opcionais; mapas antigos continuam com as camadas que possuem. A ausência de campos sazonais ou de correntes não invalida o terreno.

## Limites conhecidos
O mapa apresenta campos ambientais normalizados para exploração e construção de mundo fictício. A circulação de ventos e correntes é aproximada, não uma simulação meteorológica ou oceanográfica de precisão. A inspeção visual final e a revisão de desempenho serão feitas após todas as etapas.
