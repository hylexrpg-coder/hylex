# Atualização Hylex Verse RPG Manager v0.9.0

A v0.9.0 implementa a **Etapa 2 — Motor de Relevo e Geografia Física** do HYLEX WORLD ENGINE 2.0, partindo integralmente da v0.8.0.

## Arquivos

- `src/index.js`: geração e validação server-side das novas camadas geomorfológicas.
- `public/world-generator.worker.js`: geração client-side com os mesmos cálculos e payload.
- `public/app.js`: atualização da versão de cache do Worker.
- `public/index.html`: versão exibida.
- `docs/HYLEX-TERRAIN-ENGINE-V1.md`: especificação das camadas e limitações.

## O que muda

Cada célula do heightfield agora possui rasters derivados de inclinação (`slope`), forma do terreno (`landform`) e erosão heurística (`erosion`). As classes atuais são oceano, planície, colina/encosta, planalto/terreno elevado, montanha, pico e depressão/vale baixo. O relevo original, placas tectônicas, rios, lagos e florestas continuam presentes.

## Atualização e banco de dados

1. Substitua os arquivos do projeto pelo conteúdo deste ZIP, mantendo seus segredos e configurações locais.
2. Publique o Worker e os assets conforme o fluxo normal do projeto.
3. **Não execute migração D1**: esta versão não altera o schema.
4. Gere um novo mundo de teste para produzir as camadas geomorfológicas. Mundos já salvos continuam compatíveis, mas não recebem retroativamente os novos rasters; para isso será necessária uma futura rotina de derivação/reprocessamento.

## Validação local

- `node --check src/index.js`
- `node --check public/world-generator.worker.js`
- `node tests/world-engine-worker.test.cjs`
- `node tests/world-map-geometry.test.cjs`

O teste abrangente `tests/world-generation.test.cjs` excedeu o limite de execução desta sessão e não é declarado aprovado. Não houve deploy nem teste no D1 de produção.

## Limitações

O índice de erosão é heurístico. A renderização 3D com deslocamento real de vértices, tiles e LOD não faz parte desta entrega; os novos dados são a base para essa etapa posterior.
