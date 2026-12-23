# Hylex Maps — Status v0.16.3

- Etapa atual: **1 — Auditoria e correção da fundação**
- Status: **IMPLEMENTAÇÃO E TESTES LOCAIS CONCLUÍDOS**
- Base: checkpoint v0.16.1 (derivado do projeto v0.16.0); correções consolidadas nas entregas v0.16.2 e v0.16.3.
- Migrations: usuário confirmou todas as migrations fornecidas até agora executadas, incluindo 0028.
- Novas migrations: nenhuma.

## Correções concluídas

1. Exclusão recursiva e segura do mapa selecionado com toda sua árvore de submapas.
2. Reservas ativas de outro Mestre em qualquer nível bloqueiam a operação; a proteção é repetida dentro do `DB.batch` para evitar corrida entre consulta e exclusão.
3. Reservas próprias e expiradas da árvore são limpas junto com a operação.
4. Auditoria só é registrada quando há exclusão efetiva; remoção e auditoria são atômicas.
5. Interface do Mestre expõe exclusão com confirmação digitada pelo nome do mapa.
6. Progresso distingue geração local, validação e salvamento no servidor; porcentagens locais são monotônicas e não declaram 100% prematuramente.
7. Contrato de dados do renderizador documenta compatibilidade do modelo geográfico atual com a futura engine 3D.
8. A interface chama a implementação atual corretamente de “Globo ortográfico”; a documentação histórica não promete geometria 3D inexistente.
9. Cache-busting atualizado para app, CSS e Worker.

## Validações aprovadas

- Sintaxe de `src/index.js`, `public/app.js` e `public/world-generator.worker.js`.
- `tests/world-engine-worker.test.cjs`: paridade Worker/servidor, oito etapas, progresso monotônico, sem 100% antes do servidor, validação de payload, três resoluções e modos de geografia.
- `tests/world-map-geometry.test.cjs`: formatos geográficos, descarte de geometrias malformadas e reutilização do raster físico v8.
- `tests/world-generation.test.cjs`: 12 perfis, determinismo amostrado, não sobreposição, contenção e partições multiescala; executado isoladamente em aproximadamente 29 segundos.
- `tests/world-exploration-progress.test.py`.
- `tests/world-special-regions.test.py`.
- `tests/world-map-delete.test.py`: bloqueio de reservas ativas, proteção transacional, cascatas, auditoria e integridade FK.
- Migrations 0001–0028 carregadas em SQLite com `PRAGMA foreign_keys=ON`; verificação `foreign_key_check` sem violações no cenário de exclusão.

## Limites conhecidos / smoke test pós-publicação

- Não foi feita chamada ao D1 remoto nem publicação no ambiente do usuário.
- Após aplicar o ZIP, testar exclusão em um mapa descartável com pelo menos um submapa e confirmar que outro Mestre com reserva ativa bloqueia a operação.
- Confirmar no ambiente publicado que o atlas não exibe mapas órfãos e que o histórico administrativo registra a exclusão. Não fazer o primeiro teste em um mundo de produção com conteúdo importante.
- O progresso de gravação D1 ainda não é transmitido por lote; a interface permanece explicitamente em validação/salvamento até a resposta da API.
- A legenda contextual completa e o tratamento visual definitivo das camadas temáticas ficam para a etapa de interface; as fontes de áreas lilases foram identificadas na auditoria.

## Próxima etapa

**Etapa 2 — Reconstrução do globo verdadeiramente 3D**, somente depois do smoke test de publicação. Nenhuma migration está pendente para essa etapa.
