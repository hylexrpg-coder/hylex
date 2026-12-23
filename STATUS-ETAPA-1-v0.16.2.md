# Hylex Maps — Status v0.16.2

- Etapa atual: **1 — Auditoria e correção da fundação**
- Status: **CONCLUÍDA NO ESCOPO DE CÓDIGO E TESTES LOCAIS**
- Base: checkpoint v0.16.1 (derivado do projeto v0.16.0)
- Migrations: usuário confirmou todas as migrations fornecidas até agora executadas, incluindo 0028.
- Novas migrations: nenhuma.

## Correções entregues

1. Exclusão recursiva e segura de mapa com toda a sua árvore de submapas.
2. Bloqueio da exclusão quando houver reserva ativa de outro Mestre em qualquer nó da árvore.
3. Limpeza das reservas de edição da árvore removida e registro de auditoria atômico com a exclusão.
4. Ação de exclusão na interface do Mestre, com confirmação pelo nome do mapa.
5. Textos de progresso que distinguem preparação local, validação no servidor e persistência; percentuais locais monotônicos e sem 100% prematuro.
6. Cache-busting atualizado para app, CSS e Worker.
7. Contrato de dados do renderizador documentado para a futura engine 3D.
8. Rótulo da interface corrigido para “Globo ortográfico”; documentação histórica ajustada para identificar corretamente Canvas 2D/D3 e não prometer geometria 3D inexistente.

## Validações aprovadas

- `node --check src/index.js`
- `node --check public/app.js`
- `node --check public/world-generator.worker.js`
- `node tests/world-engine-worker.test.cjs`
- `node tests/world-map-geometry.test.cjs`
- `node tests/world-generation.test.cjs`
- `python3 tests/world-exploration-progress.test.py`
- `python3 tests/world-special-regions.test.py`
- `python3 tests/world-map-delete.test.py`
- Integridade do ZIP de entrega.
- Execução das migrations 0001–0028 em SQLite com `PRAGMA foreign_keys=ON` e teste de cascata de exclusão.

## Verificações posteriores à publicação

- Testar visualmente o botão de exclusão no navegador com um mundo de teste contendo submapas.
- Confirmar no D1 remoto que a exclusão remove todos os descendentes e registros dependentes.
- Não testar a primeira exclusão em um mundo de produção com conteúdo importante; usar cópia ou mapa de teste.

## Próxima etapa

**Etapa 2 — Reconstrução do globo verdadeiramente 3D.** Não há migration pendente para iniciar a próxima etapa.
