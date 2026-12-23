# Etapa 11 — Auditoria integral de requisitos versus código
**Estado:** EM ANDAMENTO — terceira passada, com correções de privacidade e locks  
**Versão de trabalho:** 0.25.7  
**Branch:** `feat/etapa-9-races-civilizations`

## Método e limites
A auditoria compara requisitos recuperados das conversas do Hylex Maps com código real, rotas, contratos, migrations e testes existentes. A presença de uma função ou documento não é considerada prova de comportamento em runtime.

Classificações:
- **Conforme:** evidência direta suficiente em código/teste estático.
- **Parcial:** implementação existente, mas cobertura incompleta.
- **Ausente:** não localizada.
- **Divergente:** comportamento/documentação contradiz requisito ou estado real.
- **Não comprovado:** depende de Node nativo, D1, Worker real, navegador ou inspeção visual.

Nenhuma migration foi aplicada. Nenhum teste nativo, D1, E2E ou visual foi executado nesta execução.

## Achados e correções desta passada

| Área | Evidência | Classificação | Ação |
|---|---|---|---|
| BioMend sem biomas | `src/index.js` e `tests/world-biomend.test.cjs` | Conforme estaticamente | A versão atual cria job vazio já concluído, em vez de deixá-lo em fila. |
| Prévia e aprovação | `src/index.js`, `public/app.js`, migration 0029, `tests/world-generation-preview.test.cjs` | Conforme estaticamente | Hash da geração, hash de lore, owner, expiração, estados pendente/processando/aprovado/descartado/expirado e tentativa única são verificados no código/teste. D1 concorrente real ainda não comprovado. |
| Seeds por módulo | `src/index.js`, Worker, `public/app.js`, `tests/world-module-seeds.test.cjs` | Parcialmente conforme | Manifestos e revisões existem; paridade real Worker/servidor e efeitos após regeneração dependem de execução nativa. |
| Territórios sem sobreposição/contensão | `src/index.js`, `tests/world-territory-overlap.test.cjs` | Conforme estaticamente | Criação e edição rejeitam sobreposição/contensão, permitem fronteiras compartilhadas e verificam contenção no contorno do continente. Concorrência simultânea no D1 ainda não comprovada. |
| Geometria de assentamentos | `src/index.js`, `tests/world-settlement-editor.test.cjs` | Conforme estaticamente | Coordenadas normalizadas e ponto dentro do polígono do território são validados no servidor. |
| Povos e culturas transregionais | `src/index.js`, testes de populações/culturas transfronteiriças | Conforme estaticamente | Geração separada da soberania política e seeds próprias foram localizadas. |
| Visibilidade `hinted` — atributos | Serializadores `worldPlayerEntityView`, `worldPlayerResourceView`, `worldPlayerRewardView` e teste de visibilidade | Parcial antes da correção | A primeira sanitização escondia atributos, mas não toda a geometria espacial. |
| Visibilidade `hinted` — localização | Mapeamentos de populações, assentamentos, regiões culturais/especiais, descobertas, entidades e nós rúnicos em `src/index.js` | Divergente — corrigido em 0.25.7 | Coordenadas, raios, polígonos e posições de nós eram entregues nos payloads mesmo para pistas. |
| Regiões especiais | `src/index.js`, `tests/world-special-regions.test.cjs`, documentação atualizada | Conforme estaticamente | Seed independente, geração, preview, persistência e camada existem; efeitos mecânicos automáticos não estão comprovados e permanecem metadados configuráveis. |
| Globo e LOD | `public/app.js`, Worker, contrato do renderizador | Parcial | Há renderização 3D, mas o contrato aponta malha/textura de dimensões fixas e ausência de streaming/LOD geográfico completo no globo. |
| Zoom e hierarquia detalhada | Contrato do renderizador e geração procedural | Parcial | Parte de ruas/construções/localidades é transitória/procedural no cliente, não uma camada geográfica canônica persistida. |
| Clima sazonal | documentação climática, Worker, testes climáticos | Conforme no contrato/código; runtime não comprovado | Modelo contempla quatro estações, inclinação axial, hemisférios e métricas físicas. |
| Privacidade global de todos os payloads | rotas e serializers | Parcial | Camadas principais foram examinadas, mas é necessária varredura completa de todas as rotas e cenários de descoberta. |

### Correção de privacidade aplicada em 0.25.7
Para jogadores, registros `hinted` continuam podendo apresentar uma pista textual, mas deixam de revelar a posição exata:
- entidades: `x/y = null`;
- populações: `x/y` e `influence_radius = null`;
- assentamentos: `x/y = null`;
- regiões culturais e especiais: polígono retornado vazio;
- descobertas não reveladas: `x/y = null`;
- redes rúnicas `hinted`: seus nós não são enviados, evitando vazamento de posições individuais.

Registros `public` e descobertas já efetivamente descobertas mantêm o comportamento próprio. O Mestre continua recebendo os dados completos.

Foi ampliado `tests/world-visibility-contract.test.cjs` para proteger esses contratos contra regressão. O teste foi atualizado, mas não foi executado com Node nativo nesta execução.

## Auditoria restante — ainda não concluída
1. Varredura integral de todas as rotas GET/POST/PATCH/DELETE e payloads de visibilidade.
2. Conferir escopo map_id/region_id em cada CRUD e referências cruzadas.
3. Verificar locks em todas as mutações, expiração e conflito de edição — cobertura administrativa centralizada implementada; concorrência/expiração real permanece para Etapa 12.
4. Auditar change sets/reversão, incluindo transações e conflitos.
5. Completar a matriz de clima, biomas, BioMend, ecologia, povos, civilizações, economia, política, exploração e recompensas.
6. Conferir paridade Worker/servidor, limites de payload, tarefas resumíveis e cleanup de recursos do renderizador.
7. Revisar interface, responsividade, acessibilidade e todos os modos de mapa.

## Reserva obrigatória para Etapa 12
- Instalação/execução local e Node nativo.
- Aplicação conjunta das migrations pendentes e validação D1.
- Testes de concorrência, transações, locks, expiração e jobs em ambiente Cloudflare.
- Testes de integração API/Worker e persistência real.
- Navegador/E2E e inspeção visual de 2D, globo, zoom, relevo, texturas, camadas, gestos e fullscreen.

**A Etapa 11 permanece em andamento. Não solicitar nenhuma ação local ao usuário antes da Etapa 12.**

## Novo achado — abrangência dos locks administrativos

A função `adminEditLockError` continua sendo a fonte única de validação de reserva. Em 0.25.7, a entrada da API identifica mutações administrativas em `/api/world/*`, resolve o `map_id` pelo payload ou pelo registro proprietário e verifica o lock `world_map` antes de a rota efetuar qualquer gravação. O resolvedor cobre registros por ID (biomas, populações, culturas, regiões especiais, civilizações, assentamentos, redes rúnicas, entidades, descobertas, territórios, recursos, recompensas, encontros, marcadores, guerras, frentes, BioMend e relações políticas) e ações cujo payload já contém `map_id`.

**Classificação: Conforme estaticamente / Não comprovado em concorrência real.** A verificação centralizada cobre as rotas administrativas de mutação do Hylex World e falha de forma fechada (HTTP 409) quando não consegue identificar o mapa. As rotas de coleta e tentativa de exploração foram explicitamente excluídas porque são ações de jogador, não edição administrativa. Rotas que já verificavam o lock continuam com a validação redundante, sem alterar o resultado esperado.

Foi criado `tests/world-map-edit-locks.test.cjs` para exercitar a resolução do mapa para os principais tipos de registro e verificar as exclusões das ações de jogador. O teste foi incluído em `npm run test:static`, mas não foi executado com Node nativo nesta execução. Expiração, disputa simultânea entre Mestres e resposta 423 em D1 real continuam reservadas à Etapa 12.

**Risco residual:** o lock é uma checagem anterior à gravação e não uma transação/compare-and-swap envolvendo toda a mutação; uma reserva pode mudar entre a checagem e o commit. A Etapa 12 deve testar concorrência real e, se necessário, tornar operações críticas atômicas.


## Correção 0.25.7 — cobertura centralizada de locks
- Adicionado `worldMapIdForAdminMutation`, com tabela explícita de resolução por endpoint e consultas parametrizadas para os IDs dos registros.
- O guard é aplicado após autenticação e antes dos handlers `/api/world/*`, somente para Mestres e métodos de mutação.
- Ações de jogadores (`/api/world/exploration/attempt` e `/api/world/resources/:id/harvest`) permanecem fora do guard.
- Geração de mundo/prévia e criação de mapas são excluídas porque ainda não alteram o conteúdo de um mapa já existente; submapas continuam validando o lock do mapa-pai no handler.
- Quando uma rota administrativa de mutação não permite resolver o mapa, a requisição é bloqueada com 409 em vez de prosseguir sem proteção.


## Correção 0.25.7 — reversão completa de edições de mapa
Foi identificado que a reversão de `world_map_updated` comparava o snapshot `after` (que inclui `region_data_json`) com uma consulta `current` que selecionava apenas nome, descrição, estilo e imagem. Isso fazia a comparação falhar sempre que o snapshot incluía o campo geográfico. Além disso, o `UPDATE` de reversão não restaurava `region_data_json`.

A correção inclui `region_data_json` na leitura e na comparação do snapshot atual e restaura o valor anterior junto com os demais metadados. O teste `tests/world-admin-change-sets.test.cjs` foi adicionado ao script `test:static`. O teste ainda não foi executado com Node nativo; a sintaxe da fonte será verificada isoladamente e a reversão funcional com D1 real permanece para a Etapa 12.


## Correção 0.25.7 — propriedade do mapa resolvida pelo servidor
Na primeira versão do guard central, o resolvedor aceitava `map_id` do payload antes de consultar o registro por ID. Um Mestre poderia enviar o ID de outro mapa para uma operação de atualização e fazer a checagem consultar o lock errado, ainda que a rota editasse um registro pertencente a um mapa diferente. O resolvedor foi alterado: rotas por ID agora consultam primeiro o `map_id` persistido no registro (ou no mapa relacionado, como frentes de guerra); o `map_id` do payload só é usado quando a rota representa uma criação/operação sem registro proprietário prévio. O teste de locks agora envia deliberadamente um `map_id` falso para verificar que a propriedade persistida prevalece.


## Correção 0.25.7 — reversão condicionada à reserva do próprio Mestre
A rota de reversão de snapshots validava apenas que não existia um lock conflitante. Isso permitia chamar diretamente a rota de reversão quando nenhum lock estava ativo, sem passar pelo fluxo de reserva usado pela interface. Foi adicionado `adminEditLockOwnedError`, que exige um lock ativo e não expirado para o mesmo `target_type`/`target_id`, pertencente ao Mestre autenticado. A rota de reversão agora valida primeiro conflitos e depois a posse da reserva. O teste `world-admin-change-sets.test.cjs` verifica a consulta por titular/expiração e a chamada obrigatória no handler. A concorrência real e a expiração pelo relógio do D1 continuam pendentes para a Etapa 12.
