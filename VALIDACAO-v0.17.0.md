# Validação v0.17.0

## Aprovado nesta execução
- `node --check public/app.js`
- `node --check src/index.js`
- `node --check public/world-generator.worker.js`
- `node tests/world-globe-3d-engine.test.cjs` — contrato estático da engine 3D.
- `node tests/world-engine-worker.test.cjs` — geração Worker, oito estágios e payload.
- `node tests/world-map-geometry.test.cjs` — formatos de geometria e integração do raster físico.
- `node tests/world-generation.test.cjs` — 12 perfis e partições multiescala; passou quando executado isoladamente.
- `python3 tests/world-exploration-progress.test.py`
- `python3 tests/world-special-regions.test.py`
- `python3 tests/world-map-delete.test.py`

Uma execução combinada de todos os testes excedeu o limite de tempo; os testes demorados foram repetidos isoladamente e passaram.

## Pendente / não afirmado como aprovado
- Renderização WebGL em navegador real.
- Compatibilidade Android e desempenho em GPU móvel.
- Inspeção visual de costura UV, polos e exagero vertical do relevo.
- Teste de fullscreen e resize com o canvas WebGL.

Nenhuma migration nova.
