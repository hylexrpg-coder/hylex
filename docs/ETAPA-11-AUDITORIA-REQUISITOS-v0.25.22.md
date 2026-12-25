# Etapa 11 — Auditoria integral de requisitos versus código
**Estado:** CONCLUÍDA — auditoria remota/estática; limitações e validações da Etapa 12 explicitadas  
**Versão inspecionada:** 0.25.22  
**Branch:** `feat/etapa-9-races-civilizations`  
**Commit de referência no início desta execução:** `bbd066eca0ebd898e38e1f34b7e1add2750cbaf8`

## Método e limites
Esta primeira passada compara requisitos já recuperados das conversas do projeto com arquivos, funções e testes existentes na branch. Foram inspecionados o frontend principal, o Worker de geração, trechos do backend, contratos de renderização, documentação de clima/geografia/povos/regiões especiais e os testes de regressão listados em `package.json`.

Classificações:
- **Conforme:** evidência direta suficiente no código e/ou teste estático.
- **Parcial:** existe implementação, mas não cobre toda a exigência.
- **Ausente:** não foi localizada implementação.
- **Divergente:** documentação ou comportamento contradiz o requisito/estado real.
- **Não comprovado:** depende de execução nativa, D1, navegador ou inspeção visual.

Esta entrega não declara a auditoria completa. Não foram executados Node nativo, D1, Worker real, E2E ou navegador. Nenhuma migration foi aplicada.

## Achados confirmados nesta passada

| Requisito/área | Evidência encontrada | Classificação | Observação |
|---|---|---|---|
| BioMend: mapa sem biomas não pode ficar preso em fila | `src/index.js:3332-3335`; `tests/world-biomend.test.cjs` | Conforme no código; runtime não comprovado | O job vazio inicia como `completed`, grava `completed_at`, e há reutilização concorrente do job ativo. A divergência relatada numa inspeção anterior já está corrigida nesta versão. |
| BioMend: processamento limitado, retomável e idempotente | `src/index.js:3345-3398`; `tests/world-biomend.test.cjs`; migration 0031 | Conforme estaticamente | Lotes limitados, cursor/progresso persistidos e findings com inserção idempotente. Concorrência D1 real fica para Etapa 12. |
| Clima sazonal e campos físicos | `docs/HYLEX-PLANETARY-CLIMATE-V1.md`; testes climáticos e Worker | Conforme documentalmente; runtime não comprovado | Documentação descreve quatro planos sazonais, inclinação axial, hemisférios, umidade, precipitação, ventos e correntes. |
| Renderizador 2D e globo Three.js/WebGL | `docs/HYLEX-MAP-RENDERER-CONTRACT-V1.md`; `public/app.js`; Worker | Parcial | Existem 2D e globo 3D, mas o contrato registra malha fixa 256×160 e texturas 2048×1024 sem LOD/streaming adaptativo no globo. |
| Progressão de zoom e detalhe | `docs/HYLEX-MAP-RENDERER-CONTRACT-V1.md` | Parcial | O mapa 2D possui oito estágios de frequência/textura e sete níveis de detalhe. Parte das localidades, ruas e construções é procedural/transitória no navegador, não geografia canônica persistida. |
| Povos transfronteiriços e independentes de soberania | `src/index.js:1406-1446`; `tests/world-cross-border-populations.test.cjs`; `tests/world-cultural-cross-border.test.cjs` | Conforme estaticamente | Há geração separada para povos e culturas transregionais; os registros não exigem um país/civilização. |
| Privacidade de camadas com visibilidade hinted | `src/index.js:23-37,2787-2809`; `tests/world-visibility-contract.test.cjs` | Conforme para serializers/camadas testadas; cobertura global pendente | Serializadores ocultam dados sensíveis de pistas hinted. A auditoria ainda precisa percorrer todos os endpoints e payloads. |
| Regiões especiais e seed independente | `src/index.js:306-320,1448-1488,1518-1520,2728-2736`; `tests/world-special-regions.test.cjs` | Conforme estaticamente | O módulo `special_regions` já está registrado e é usado na prévia/aprovação. |
| Documentação de regiões especiais | `docs/HYLEX-SPECIAL-REGIONS-V1.md` | Divergente — corrigido nesta entrega | O documento dizia que a Etapa 11 ainda adicionaria o módulo de seed. Foi atualizado para refletir a implementação existente. |

## Correção aplicada nesta entrega
- Atualizado `docs/HYLEX-SPECIAL-REGIONS-V1.md`: agora identifica geração, seed independente, dependências, uso em prévia/aprovação, geração em continentes/ilhas e limitações mecânicas como estado já implementado.
- Nenhuma lógica de produção ou migration foi alterada nesta passada.

## Matriz da auditoria integral — status

| Área obrigatória | Estado |
|---|---|
| Experiência cartográfica, fullscreen, toque, pan e zoom | Parcialmente auditada; validação visual pendente |
| Globo, relevo, texturas, camadas, fallback e limpeza | Parcialmente auditada; execução visual pendente |
| Escalas físicas e progressão de detalhe | Parcialmente auditada; lacunas de LOD 3D e persistência identificadas |
| Seeds, módulos, dependências e regeneração | Parcialmente auditada |
| Prévia, aprovação, descarte, expiração e hash | Pendente de auditoria aprofundada |
| Geografia, polígonos, hierarquia e sobreposição | Parcialmente auditada |
| Editor de continentes/territórios, locks e auditoria | Pendente de auditoria aprofundada |
| Assentamentos e escalas | Pendente de auditoria aprofundada |
| Clima, biomas e métricas | Parcialmente auditada |
| Ecossistemas e BioMend | Parcialmente auditada |
| Povos, raças, culturas e civilizações | Parcialmente auditada |
| Visibilidade e privacidade de todas as rotas | Parcialmente auditada |
| Segurança, autorização, concorrência e limites | Pendente de auditoria aprofundada |
| Persistência, migrations e compatibilidade D1 | Não comprovado sem Etapa 12 |
| Interface, responsividade e acessibilidade | Não comprovado sem navegador/inspeção na Etapa 12 |

## Próxima passada
Continuar o exame sistemático de:
1. Manifestos de seeds, dependências e propagação de revisões para todos os módulos.
2. Prévia/aprovação: ownership, expiração, hash, uso único, descarte e regeneração.
3. Geometrias: polígonos simples, contenção, sobreposição, limites e coordenadas.
4. Editor administrativo: locks, concorrência, auditoria, validação de mapa/território e preservação de IDs.
5. APIs públicas: autorização, escopo por mapa, filtragem de visibilidade e campos retornados.
6. Assentamentos, clima, biomas, BioMend, povos e civilizações em suas rotas de CRUD e agregação.
7. Correspondência entre `npm run test:static` e todos os arquivos de teste; cobertura e falsos positivos dos testes baseados em regex.

## Reserva obrigatória para Etapa 12
- Node nativo e execução integral de testes.
- Migrations e D1, incluindo concorrência e integridade transacional reais.
- Worker real, persistência, jobs e retomada em ambiente Cloudflare.
- Navegador, E2E, acessibilidade prática e inspeção visual de mapa 2D, globo, zoom, relevo, texturas, gestos, fullscreen e fallback.

**Regra:** nenhuma dessas tarefas será solicitada ao usuário antes da Etapa 12.


## Correções subsequentes incorporadas até v0.25.16
- v0.25.3: sanitização das coordenadas e geometrias de registros `hinted` na API de jogador, mantendo coordenadas de descobertas já realizadas.
- v0.25.4: verificação centralizada do lock do mapa em mutações administrativas de camadas, com resolução do mapa proprietário e exclusão das ações de jogador de coleta/exploração.
- v0.25.5: correção da reversão de mapas para comparar e restaurar `region_data_json`.
- v0.25.6: rotas por ID passaram a resolver a propriedade pelo `map_id` persistido, sem confiar no ID informado pelo cliente.
- v0.25.16: reversões de snapshots passaram a exigir lock ativo do mesmo alvo pertencente ao Mestre autenticado.

## Limitações de validação
Os testes de regressão foram adicionados ao `npm run test:static`, mas não foram executados com Node nativo nesta execução. Sintaxe e contratos selecionados foram inspecionados em V8 isolado. D1 real, Worker runtime, concorrência simultânea, expiração de locks, browser, E2E e validação visual continuam reservados à Etapa 12.


## Correção 0.25.16 — cobertura das rotas de criação e simulação
O teste de resolução de locks foi ampliado para as rotas administrativas de criação e simulação que recebem `map_id` no payload, incluindo populações, regiões culturais/especiais, civilizações, assentamentos, redes rúnicas, entidades, descobertas, economia, BioMend, relações políticas, controle territorial, simulação, recursos, recompensas, encontros e marcadores. Isso protege o caminho alternativo de resolução usado quando o registro ainda não existe e o mapa proprietário precisa ser identificado a partir do corpo da requisição.


## Correção 0.25.16 — locks de conta e cargo em todas as operações administrativas
A auditoria identificou que o lock `user` era consultado na edição do perfil, mas não em todas as operações que alteram a conta ou seus vínculos. A reserva agora também é consultada na edição do personagem de Cena, redefinição de senha provisória, concessão/remoção/suspensão de acesso de Mestre e atribuição/remoção de cargos. As operações de vínculo verificam tanto o lock da conta quanto o lock do cargo, incluindo as rotas da folha salarial HAREX que escrevem nas mesmas tabelas de vínculo.

Foi criado `tests/admin-edit-lock-coverage.test.cjs` e incluído em `npm run test:static`. A sintaxe do Worker e dos testes foi conferida isoladamente em V8; a execução da suíte com Node nativo, disputa concorrente e resposta 423 em D1 real permanecem pendentes para a Etapa 12.


## Correção 0.25.16 — upserts de cargos também respeitam locks
A auditoria encontrou dois caminhos `INSERT ... ON CONFLICT DO UPDATE` que poderiam atualizar cargos existentes sem passar pelos handlers PATCH/PUT protegidos: `/api/admin/roles` e `/api/harex/payroll/roles`. Ambos agora consultam o lock `role` quando o ID/nome resolve para um cargo existente; a criação de um cargo novo continua sem exigir reserva prévia. O teste `admin-edit-lock-coverage.test.cjs` passou a verificar esses caminhos.


## Correção 0.25.16 — token de lock não é mais exposto
As rotas GET e POST de `/api/admin/edit-locks` usavam `SELECT l.*`, expondo `lock_token` a todos os Mestres na listagem e ao titular na aquisição. A interface não consome esse token. As consultas agora retornam apenas ID, tipo/alvo, titular, expiração, timestamps e dados de exibição do titular. O teste de cobertura verifica que as respostas não selecionam `l.*` nem incluem `lock_token`. Também foi corrigido o texto da interface que ainda afirmava que geometrias de mapas não eram restauradas; snapshots de mapa incluem `region_data_json`.


## Ajuste 0.25.16 — teste de privacidade com escopo correto
A primeira asserção do teste de token examinava todo o handler POST, incluindo a instrução de INSERT que precisa armazenar o token no banco, e portanto era mais ampla que o contrato público. A asserção agora examina especificamente a consulta de resposta após a aquisição, sem proibir a gravação interna do token. O contrato protegido continua sendo: nenhuma resposta HTTP seleciona ou devolve `lock_token`.


## Ajuste 0.25.16 — intervalo completo no teste de snapshot
A execução do contrato de reversão em V8 isolado identificou uma limitação do próprio teste: a janela fixa de 1.800 caracteres terminava antes da declaração do snapshot `after`, embora o código incluísse `region_data_json`. O teste agora delimita o bloco até a criação do change set, cobrindo o conteúdo integral da atualização do mapa. Essa foi uma correção do teste, não do comportamento do Worker.


## Verificação remota adicional desta execução
- Worker e frontend passaram pela verificação sintática em V8 isolado.
- Os contratos `admin-edit-lock-coverage` e `world-admin-change-sets` passaram por harnesses V8 isolados; o teste `world-map-edit-locks` teve também a resolução de 20 rotas/variações conferida por harness dedicado.
- Isso não equivale à execução dos arquivos `.cjs` pelo Node nativo nem substitui D1, Worker runtime, concorrência, browser ou E2E.
- As respostas GET/POST de locks agora selecionam apenas campos de apresentação; `lock_token` permanece interno ao banco e não é retornado pela API.


## Correção 0.25.16 — renovação de reservas de edição
A auditoria confirmou que os locks tinham lease de 12 minutos, mas a interface não os renovava. Uma edição demorada poderia perder a reserva enquanto o Mestre ainda trabalhava. A API mantém a aquisição idempotente para o titular; a atualização SQL preserva o ID quando o mesmo titular renova e substitui o ID quando outro titular adquire após expiração. O frontend acompanha reservas explícitas (formulário de reserva, edição de cargo e reversão), renova a cada quatro minutos e também ao retornar à aba visível. Em caso de 423/404, remove o acompanhamento e avisa quando a edição de cargo perdeu sua reserva. O teste `admin-lock-heartbeat.test.cjs` cobre o contrato de lease, titularidade e renovação.

A renovação não mantém locks após fechamento da aba ou perda de sessão: a reserva continua limitada por expiração. A execução em navegador e o comportamento sob throttling/background continuam pendentes para a Etapa 12.


## Ajustes 0.25.16 — contrato de teste e comunicação visual
O teste de lease foi alinhado à forma real do SQL (`VALUES(..., datetime('now','+12 minutes'))`). A interface agora descreve claramente a renovação automática a cada quatro minutos e a expiração em até 12 minutos após fechar a aba ou perder a sessão. O harness V8 isolado do teste de heartbeat passou após a correção.


## Correção 0.25.16 — reserva obrigatória para mutações protegidas
A auditoria identificou que `adminEditLockError` apenas consultava conflitos: se não existisse reserva, a mutação prosseguia sem adquirir uma. Isso deixava uma janela em que Mestres poderiam alterar simultaneamente o mesmo alvo sem que o sistema tivesse um titular de reserva. O guard central agora faz aquisição atômica via `INSERT ... ON CONFLICT ... WHERE` quando o alvo está livre, renova a reserva se o titular já for o Mestre atual e bloqueia com HTTP 423 se a reserva pertencer a outro Mestre. A aquisição automática gera evento de auditoria. A mudança cobre os handlers que já passam pelo guard, incluindo a proteção central das mutações de camadas do Hylex World. A exclusão de árvores de mapas mantém sua verificação própria dentro do batch D1.

A interface explica que mutações protegidas adquirem a reserva automaticamente ao salvar e que a reserva manual com heartbeat é adequada para edições longas. O teste `admin-lock-mandatory-acquisition.test.cjs` verifica aquisição, renovação, bloqueio de outro titular e auditoria. O contrato transacional real e as disputas concorrentes continuam pendentes para a Etapa 12.


## Verificação adicional após a correção de aquisição obrigatória
- Worker e frontend: sintaxe OK em V8 isolado.
- Harnesses V8 dos contratos de heartbeat, aquisição obrigatória, cobertura de locks administrativos e reversão de snapshots: PASS.
- Harness dedicado do guard central simulou Mestre A adquirindo, Mestre B recebendo 423 e Mestre A renovando a mesma reserva sem trocar o ID; houve um único evento de aquisição auditado.
- Os 22 testes `.cjs` estão registrados em `test:static`, mas a suíte não foi executada por Node nativo nesta etapa. D1/Worker runtime, concorrência real e navegador permanecem pendentes.


## Correção 0.25.17 — testes SQLite fora do fluxo npm
A auditoria do inventário encontrou três testes Python/SQLite no diretório tests/ que não eram chamados por nenhum script do package.json: world-exploration-progress.test.py, world-map-delete.test.py e world-special-regions.test.py. Embora os 22 testes CJS estivessem registrados em test:static, esses contratos de migração, chaves estrangeiras, exclusão em cascata e progresso de exploração ficavam fora do fluxo npm.

Foi adicionado tests/run-sqlite-tests.cjs, que localiza Python 3 de forma multiplataforma (Windows: py -3 ou python; outros ambientes: python3 ou python) e executa explicitamente os três testes. O package.json agora oferece npm run test:sqlite e npm run test:all; o script test:static foi preservado para não mudar silenciosamente seu contrato existente.

**Validação desta correção:** inspeção estática do executor e conferência do inventário. Não foi possível executar Node nativo nem Python/SQLite a partir deste ambiente de manutenção remota; portanto, a execução efetiva desses três testes continua pendente e deve ser feita na Etapa 12. O teste SQLite em memória também não substitui D1 real.


## Correção 0.25.18 — cobertura dos caminhos alternativos de lock
A revisão da própria matriz de testes de locks encontrou que o resolvedor central aceitava map_id do corpo para rotas de geração/avanço, mas a lista de regressão não exercitava todas essas rotas. Foram incluídos os caminhos de regiões, biomas, geração de biomas, lore, geração/avanço de economia e ecologia e criação de guerras, além das rotas já cobertas. O teste continua verificando que IDs persistidos prevalecem sobre map_id adulterado em rotas por ID e que operações de criação usam o mapa informado no payload.

**Validação:** conferência do código e ampliação das asserções. A execução do arquivo CJS com Node nativo permanece pendente para a Etapa 12.


## Correção 0.25.19 — minimização de dados da API pública de mapas
A auditoria da rota GET /api/world/maps encontrou duas projeções com SELECT * que eram devolvidas diretamente a jogadores: mapas (incluindo region_data_json com seed raiz/seeds de módulos e created_by) e territórios (incluindo notes administrativas). Foram criados os serializadores worldPlayerMapView e worldPlayerMapRegionView, usados apenas para jogadores. O Mestre continua recebendo os registros completos. Para preservar o renderizador público, a projeção de mapa mantém as propriedades físicas e somente os metadados geométricos necessários (kind, boundary e manual_geometry), removendo seeds internas por módulo e parâmetros administrativos. A seed raiz, escala, rótulo de escala e extensão são preservados porque já compõem a identificação pública do mapa e são usados pela cartografia determinística. A projeção de território omite notes, preservando os dados territoriais usados na exploração.

**Regressões adicionadas:** world-visibility-contract.test.cjs verifica remoção de seeds/created_by/notas e preservação da geometria, propriedades físicas e campos territoriais públicos. **Validação desta execução:** inspeção estática das alterações e sintaxe dos testes não executada com Node nativo; a execução integral e a compatibilidade real com o renderizador permanecem pendentes da Etapa 12.


## Ajuste 0.25.20 — compatibilidade com a cartografia pública
A inspeção dos consumidores frontend mostrou que a seed raiz é usada na cartografia determinística e exibida no cabeçalho do mapa; escala, rótulo e extensão também controlam informações visíveis e a identificação do nível geográfico. A projeção pública foi ajustada para manter esses campos, além de boundary e physical, enquanto continua omitindo module_seeds e metadados administrativos. O teste de contrato agora protege explicitamente essa compatibilidade.


## Correção 0.25.21 — identificadores internos em marcadores
A leitura do contrato do frontend confirmou que a interface pública usa nome, categoria, coordenadas e descrição dos marcadores, mas não consome linked_character_id. Como a rota GET /api/world/maps retornava SELECT * para marcadores, o identificador interno do personagem associado era exposto sem necessidade. Foi criado worldPlayerMapMarkerView e aplicado apenas à resposta de jogadores; o Mestre mantém o registro completo. O teste world-visibility-contract.test.cjs agora garante a omissão desse campo e a preservação dos dados cartográficos necessários.


## Fechamento da Etapa 11 — v0.25.22
A auditoria foi encerrada no escopo remoto/estático. O inventário confirmou 31 migrations, 22 testes CJS em test:static e três testes Python/SQLite agora integrados a test:sqlite/test:all. Foram revisados backend, frontend, Worker de geração, contratos documentais e testes. A matriz completa, com classificações e limitações conhecidas, foi consolidada em docs/ROADMAP-ETAPAS-10-11-12.md.

A conclusão da Etapa 11 não declara todos os requisitos como plenamente implementados: o globo 3D não possui LOD geométrico/textural adaptativo; detalhes finos urbanos do 2D podem ser transitórios; clima é heurístico; efeitos mecânicos de regiões especiais não são aplicados automaticamente. Esses pontos estão explicitamente classificados como parciais/limitações, para decisão após validação prática. A privacidade do GET principal de mapas foi endurecida em v0.25.19–0.25.21, incluindo mapa, território e marcadores.

**Verificações desta execução:** sintaxe isolada em V8 de frontend, Worker, servidor (com normalização ESM apenas para parsing), teste de visibilidade e executor SQLite; harness direto dos serializadores públicos confirmou preservação de geometria, propriedades físicas, seed raiz e campos territoriais, e remoção de seeds internas, autoria, notas administrativas e IDs internos de personagem. Isso não equivale a Node/Python nativos, D1, Worker real, navegador ou inspeção visual.
