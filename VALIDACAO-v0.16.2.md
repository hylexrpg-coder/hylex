# Validação v0.16.2

## Aprovado

- Sintaxe: `src/index.js`, `public/app.js`, `public/world-generator.worker.js`.
- `tests/world-engine-worker.test.cjs` (inclui monotonicidade do progresso local e bloqueio de 100% antes do servidor).
- `tests/world-map-geometry.test.cjs`.
- `tests/world-generation.test.cjs` (12 perfis, determinismo amostrado, não sobreposição e partições; ~28 s).
- `tests/world-exploration-progress.test.py`.
- `tests/world-special-regions.test.py`.
- `tests/world-map-delete.test.py` (inclui a guarda transacional para evitar corrida com reservas ativas e auditoria apenas em exclusão efetiva).
- Verificação estática dos rótulos/documentação: nenhuma chamada atual de “Globo 3D” na interface; o modo está identificado como projeção ortográfica Canvas 2D.
- Todas as migrations `0001`–`0028` aplicadas em SQLite em memória, com chaves estrangeiras habilitadas; testada exclusão recursiva incluindo guerras e frentes.

## Limites conhecidos

- Não foi feita chamada ao D1 remoto.
- Não foi possível fazer smoke test visual do ambiente publicado.
- O progresso da fase de gravação D1 ainda não é transmitido por lote; a interface permanece em estado explícito de validação/salvamento até a resposta.

## Migrations

Nenhuma migration adicionada.
