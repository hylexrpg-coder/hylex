# Validação local — v0.9.0

## Aprovado

- `node --check src/index.js`
- `node --check public/world-generator.worker.js`
- `node --check public/app.js`
- `node tests/world-engine-worker.test.cjs`: paridade Worker/servidor nas densidades compact, standard e vast; validação dos três rasters novos; modos ilhas e supercontinente; proteção de payload.
- `node tests/world-map-geometry.test.cjs`: geometria cartográfica e integração do heightfield/hidrografia.

## Não aprovado / inconclusivo

- `node tests/world-generation.test.cjs` excedeu o limite de execução de 300 segundos nesta sessão. Não declarar como aprovado.
- Nenhum deploy foi executado. Nenhuma validação foi feita em D1 de produção.

## Compatibilidade

Os campos geomorfológicos novos são opcionais na validação de payload físico v8. Mapas antigos sem `slope`, `landform` e `erosion` continuam aceitos. Nenhuma migração de banco é necessária.
