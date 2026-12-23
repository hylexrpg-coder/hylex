# Validação v0.17.2

Executar antes da entrega:

- `node --check public/app.js`
- `node --check src/index.js`
- `node --check public/world-generator.worker.js`
- `node tests/world-globe-3d-engine.test.cjs`
- `node tests/world-engine-worker.test.cjs`
- `node tests/world-map-geometry.test.cjs`
- `node tests/world-generation.test.cjs`
- `python3 tests/world-exploration-progress.test.py`
- `python3 tests/world-special-regions.test.py`
- `python3 tests/world-map-delete.test.py`

Os testes estáticos e de lógica não comprovam a qualidade visual da esfera. A inspeção em navegador real continua obrigatória.
