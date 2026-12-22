# Validação — v0.14.0

## Verificações realizadas
- Sintaxe JavaScript do servidor e frontend (`node --check`).
- Migration 0027 executada em SQLite com tabelas-pai mínimas; inserção, leitura, constraints e exclusão em cascata testadas.
- Testes `world-engine-worker.test.cjs` e `world-map-geometry.test.cjs`.
- Verificação estática dos endpoints CRUD, filtragem de visibilidade, serialização da camada e renderização 2D/globo.
- Integridade do ZIP verificada com `unzip -t`.

## Não realizados
- Não houve deploy no GitHub, Cloudflare ou D1 remoto.
- Não foi executado teste visual em navegador conectado nem teste de interação real no dispositivo.
- Não houve execução da suíte `world-generation.test.cjs` nesta entrega.
- `rules_json` e `effects_json` são metadados; efeitos automáticos no sistema de fichas/jogo não fazem parte desta versão.
