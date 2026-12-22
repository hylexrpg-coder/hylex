# Validação v0.15.0 — Etapa 8

## Testes executados
- `node --check src/index.js` — aprovado.
- `node --check public/app.js` — aprovado.
- `node tests/world-engine-worker.test.cjs` — aprovado: paridade de geração em três resoluções, oito etapas de progresso, rasters/clima/biomas, validação de payload, modos ilha/supercontinente e proteção da API.
- `node tests/world-map-geometry.test.cjs` — aprovado: sete formatos, dados malformados e integração física v8.
- `python tests/world-special-regions.test.py` — aprovado: migration 0027 e regras de integridade em SQLite local.
- Verificações estáticas da Etapa 8 — aprovadas: malha de elevação chamada no render do globo, amostragem do raster físico, deslocamento radial, sombreamento de encostas, LOD por zoom e preservação das camadas existentes.
- Integridade do ZIP (`unzip -t`) — aprovada.

## Não executado / limites
- `tests/world-generation.test.cjs` não foi executado nesta entrega.
- Não foi feita inspeção visual automatizada em navegador real nem teste de FPS em dispositivos; a responsividade visual deve ser conferida no ambiente publicado.
- Nenhum deploy para GitHub, Cloudflare ou D1 foi realizado.
- Nenhuma migration nova é necessária.

## Nota técnica
O globo usa uma malha geográfica limitada e adaptativa. Cada célula amostra a elevação, estima a inclinação local e desloca seus vértices radialmente. O recorte do continente evita pintar o oceano com a paleta de terreno. A geometria é visual e não altera o dado geográfico persistido.
