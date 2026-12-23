# Validação v0.17.3

## Executado nesta revisão

- `node --check public/app.js` — passou.
- `node --check src/index.js` — passou.
- `node --check public/world-generator.worker.js` — passou.
- `node tests/world-globe-3d-engine.test.cjs` — passou, incluindo uso de `heights[i]`, tratamento de altitude inválida/oceano e redimensionamento do fallback fullscreen.
- `node tests/world-engine-worker.test.cjs` — passou (paridade em 3 resoluções, 8 etapas de progresso, rasters e payload).
- `node tests/world-map-geometry.test.cjs` — passou (7 formatos e dados malformados; integração física v8).
- `node tests/world-generation.test.cjs` — passou (12 perfis, continentes/ilhas determinísticos, não sobreposição, contenção territorial e partição multiescala).
- `python3 tests/world-exploration-progress.test.py` — passou.
- `python3 tests/world-special-regions.test.py` — passou.
- `python3 tests/world-map-delete.test.py` — passou.

## Limitação visual

Uma tentativa de captura com Chromium headless não conseguiu inicializar EGL/ANGLE/WebGL neste ambiente (ausência de display/driver funcional). Isso não é considerado teste visual aprovado. A inspeção em navegador real com WebGL continua obrigatória.
