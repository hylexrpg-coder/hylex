# Validação v0.16.0 — Etapa 9

## Implementado

- Migration 0028 para progresso persistente por personagem e descoberta.
- Upsert idempotente por par `discovery_id + character_id`.
- Contadores separados de tentativas, sucessos, parciais e falhas.
- Progresso atribuído ao proprietário do personagem, mesmo quando a tentativa é registrada por Mestre.
- API de mapas com filtro por usuário para jogadores e visão agregada para Mestres.
- Diário de exploração no painel de sistemas vivos do mundo.
- Diagnóstico de tabelas obrigatórias atualizado.

## Testes previstos/executados

- `node --check src/index.js`
- `node --check public/app.js`
- `node tests/world-engine-worker.test.cjs`
- `node tests/world-map-geometry.test.cjs`
- `python3 tests/world-exploration-progress.test.py`
- `python3 tests/world-special-regions.test.py`
- `unzip -t` no pacote final.

## Limitações

- Testes SQLite locais validam estrutura, constraints, upsert e cascata; não equivalem a executar a migration no D1 remoto.
- Não houve deploy em GitHub/Cloudflare nem teste visual em navegador real nesta entrega.
- A descoberta global continua compartilhada no mundo; o novo diário mantém a contribuição e o histórico de cada personagem.
