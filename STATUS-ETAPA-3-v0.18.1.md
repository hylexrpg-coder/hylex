# Status — Etapa 3: Motor Climático (v0.18.1)

**Estado: EM ANDAMENTO.** O núcleo climático v2 e a primeira integração cartográfica estão implementados.

## Implementado
- Quatro rasters de temperatura sazonal e temperatura média anual.
- Direção/intensidade de correntes oceânicas e influência térmica costeira aproximada.
- Transporte atmosférico de umidade e precipitação orográfica.
- Seletor de camadas no Hylex Maps: temperatura anual, quatro estações, precipitação, umidade, ventos e correntes oceânicas.
- Renderização climática no mapa 2D, no globo D3 de fallback e na textura do globo WebGL.
- Decodificação opcional dos novos rasters para preservar mapas antigos.
- Cache de raster, legenda contextual e CSS responsivo para o seletor.
- Worker e servidor continuam com o mesmo corpo do gerador climático.

## Pendências
- Revisar numericamente os gradientes de clima e a direção das correntes com cenários controlados.
- Executar a suíte Node completa em checkout local.
- Conferir payload e persistência de mapas gerados em compact, standard e vast por execução real.
- Revisão visual global permanece reservada para o final de todas as etapas, conforme combinado.

## Banco e publicação
- Nenhuma migration D1.
- Nenhum merge, deploy ou publicação.
- A etapa continua aberta; não iniciar a Etapa 4 ainda.
