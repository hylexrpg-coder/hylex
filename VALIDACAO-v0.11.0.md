# Validação v0.11.0 — Etapa 4

## Aprovado

- `node --check src/index.js`
- `node --check public/world-generator.worker.js`
- `node tests/world-engine-worker.test.cjs` — paridade servidor/Worker em compact, standard e vast; oito fases; validação do payload; ilhas e supercontinente; raster e manchas de bioma; limites de payload.
- `node tests/world-map-geometry.test.cjs` — geometrias e integração física.
- Verificação do ZIP com `unzip -t`.

## Não aprovado / não executado

- `tests/world-generation.test.cjs` não foi executado nesta validação; a execução anterior dessa suíte no projeto v0.10.0 havia excedido o limite de tempo. Não é declarado aprovado nesta versão.
- Não houve deploy GitHub/Cloudflare nem validação em D1 de produção.
- A visualização da camada de biomas no mapa não foi alterada nesta etapa; os dados são gerados e persistidos no payload físico.

## Banco de dados

Nenhuma migration D1 necessária.

## Limitações do modelo

Classificação ecológica heurística. Não simula sucessão ecológica, ciclos de nutrientes, incêndios, migração ou competição de espécies. Grandes manchas usam geometria generalizada; `biomeRaster` é a fonte de detalhe por célula.
