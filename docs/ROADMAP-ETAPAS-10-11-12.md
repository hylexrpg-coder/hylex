# Hylex Maps — Roadmap final das Etapas 10, 11 e 12

## Etapa 10 — Validação técnica remota (encerrada)

Objetivo: concluir todas as verificações que podem ser feitas remotamente, sem exigir qualquer ação do usuário e sem confundir inspeção de código com execução real da aplicação.

Escopo remoto concluído:
- Revisão do script `test:static`; na versão 0.25.22 há 22 testes CJS registrados, além de três testes Python/SQLite integrados por `test:sqlite` e `test:all`.
- Verificação sintática isolada em V8 do servidor (após normalização apenas da sintaxe ESM para o parser), frontend, Worker e contratos selecionados. A Etapa 11 acrescentou verificações adicionais de serializadores públicos.
- Verificação dos presets de densidade e dos campos de clima sazonal no servidor/Worker.
- Revisão das correções de coordenadas geográficas normalizadas e do regex de densidade do globo.
- Registro das evidências e das limitações no relatório de encerramento.

Limites transferidos para a Etapa 12:
- Execução de `npm run test:static` com Node nativo e investigação definitiva do teste sazonal do Worker.
- Aplicação/execução de migrations e qualquer operação de banco D1.
- Testes de integração de APIs, persistência, concorrência, expiração e retomada.
- Execução no navegador e inspeção visual real de 2D, D3, WebGL, gestos, tela cheia, zoom, relevo, texturas, overlays e fallback.

Critério de saída da Etapa 10: verificações remotas concluídas, correções conhecidas desta etapa registradas e todas as validações que exigem ambiente local explicitamente transferidas para a Etapa 12. A Etapa 10 não declara aprovação de runtime, D1 ou visual que não foi executada.

## Etapa 11 — Auditoria integral de requisitos versus código

Objetivo: comparar o que foi solicitado nas conversas do projeto com o comportamento efetivamente implementado em todo o repositório.

A auditoria não se limita aos arquivos criados nas Etapas 2–9. Deve percorrer frontend, backend, Worker, banco/migrations, contratos, estilos, documentação, testes, permissões e fluxos administrativos/públicos.

### Matriz obrigatória de auditoria

1. Experiência cartográfica: interação semelhante a mapas navegáveis, tela cheia, toque/gestos, pan, zoom, câmera e controles.
2. Globo: geometria esférica real, relevo, rotação, texturas, camadas, desempenho, fallback e limpeza.
3. Progressão de escala: densidades, escalas físicas, zoom progressivo, texturas e detalhe coerente com a geografia, sem simplesmente esticar uma textura única.
4. Geração: seeds determinísticas e independentes, módulos, dependências, repetibilidade, limites de execução e retomada.
5. Prévia e aprovação: propriedade, expiração, hash, aprovação única, descarte, regeneração e proteção contra payload desatualizado.
6. Geografia: planetas, continentes, ilhas, arquipélagos, territórios, regiões, hierarquia, polígonos, contenção e não sobreposição.
7. Edição: criação e alteração de continentes/territórios, vértices, câmera, bloqueios administrativos, auditoria e preservação de IDs.
8. Assentamentos: cidades, vilas e outros tipos, coordenadas, território, associações e apresentação por escala.
9. Clima e ambiente: temperatura anual/sazonal, hemisférios, precipitação, umidade, ventos, correntes oceânicas, relevo, biomas e métricas.
10. Ecossistemas e BioMend: compatibilidade ambiental, populações, recursos, diagnóstico, retomada, idempotência, recomendações e aprovação explícita.
11. Povos e raças: grupos indígenas, maiorias, minorias, diásporas, nômades, sazonais e isolados; independência de cidades, países e civilizações.
12. Cultura e civilizações: idiomas, crenças, tradições, alcance cultural, associação opcional e independência de soberania territorial.
13. Visibilidade e privacidade: público, oculto e secreto em todas as camadas, APIs, cartões, mapas, globo e payloads.
14. Segurança e integridade: papéis, autorização, escopo por mapa, validação de entrada, locks, auditoria, concorrência e limites.
15. Persistência e compatibilidade: migrations, schema legado, dados existentes, contratos entre app/servidor/Worker e comportamento de falha.
16. Interface e documentação: controles conectados a ações reais, estados vazios/erro/carregamento, acessibilidade básica, responsividade e instruções fiéis.

### Classificação de cada requisito

- **Conforme:** requisito comprovado no código e por teste/evidência adequada.
- **Parcial:** existe, mas cobre apenas parte do comportamento solicitado.
- **Ausente:** não há implementação correspondente.
- **Divergente:** o código faz algo diferente do combinado.
- **Não comprovado:** parece existir, mas não foi possível demonstrar funcionamento.

### Entrega da Etapa 11

- Inventário de arquivos e subsistemas auditados.
- Matriz requisito → arquivos/funções/rotas/tabelas → evidência → classificação.
- Lista de divergências, omissões, regressões e riscos, priorizados por severidade.
- Correção de todos os defeitos corrigíveis dentro do escopo, mantendo compatibilidade e sem apagar dados.
- Testes de regressão para cada correção.
- Relatório explícito do que não pôde ser comprovado e do que depende da Etapa 12.

A auditoria deve usar as conversas e decisões do projeto como fonte de requisitos; documentação antiga ou comentários do próprio código não substituem o que o usuário efetivamente pediu.

## Etapa 12 — Aplicação local e validação prática final

Objetivo: concentrar todas as ações que dependem do usuário ou do ambiente local, incluindo a aplicação das migrations acumuladas e a validação real da aplicação.

A Etapa 12 começa quando o usuário estiver em casa e atualizar o projeto para a branch de entrega acordada. Até lá, não solicitar que o usuário execute comandos, scripts, instalações, configurações, migrations ou verificações locais.

Sequência:
1. Confirmar branch, versão e commit recebidos.
2. Conferir backup/ambiente de destino e identificar exatamente quais migrations ainda não foram aplicadas.
3. Aplicar as migrations acumuladas na ordem, primeiro em ambiente de teste e depois no ambiente definitivo autorizado.
4. Executar `npm run test:static` com Node nativo e os testes de integração.
5. Validar APIs, Workers, persistência D1, concorrência, expiração e retomada de jobs.
6. Abrir a aplicação e percorrer os fluxos completos como Mestre e jogador.
7. Inspecionar mapa 2D, globo, zoom, relevo, texturas, camadas, edição, prévia, geração, clima, biomas, BioMend, povos e civilizações.
8. Corrigir regressões encontradas e repetir os testes afetados.
9. Entregar pacote ZIP final, lista de migrations efetivamente aplicadas e relatório de validação.

A Etapa 12 não autoriza por si só merge, alteração de `main`, publicação ou deploy. Essas ações exigem autorização explícita do usuário.

## Regras permanentes de execução

- Trabalhar uma etapa por vez.
- Entregar ZIP atualizado nas entregas de implementação.
- Nenhuma ação local do usuário e nenhuma migration antes da Etapa 12.
- Não realizar merge, deploy, publicar ou modificar `main` sem autorização explícita.
- Não disparar GitHub Actions/workflows.
- Distinguir claramente verificações estáticas, testes isolados, Node nativo, D1, navegador e inspeção visual.
- Preservar dados existentes, IDs, visibilidade e separação de permissões.


## Fechamento remoto da Etapa 11 — v0.25.22

**Estado:** auditoria de requisitos versus código concluída no escopo remoto/estático. Isso não significa que todos os requisitos de produto estejam integralmente implementados nem que o runtime esteja aprovado. As classificações abaixo tornam explícitas as diferenças e limitações identificadas.

### Inventário conferido na branch de desenvolvimento
- Backend/Worker Cloudflare: `src/index.js`.
- Frontend: `public/app.js`.
- Worker de geração no navegador: `public/world-generator.worker.js`.
- Banco: 31 arquivos SQL de migration, numerados até `0031_world_biomend_jobs.sql`; nenhuma migration foi aplicada durante esta etapa.
- Testes: 22 arquivos `.test.cjs` registrados em `test:static`, três testes `.test.py` integrados por `tests/run-sqlite-tests.cjs`, e scripts `test:sqlite`/`test:all`.
- Contratos documentais revisados: renderizador, clima planetário, regiões especiais e roadmap.

### Matriz final requisito → evidência → classificação

| Requisito | Evidência principal | Classificação |
|---|---|---|
| Mapa navegável 2D, pan, zoom, pinch e fullscreen | `public/app.js`; contrato do renderizador | Parcial — código presente; visual e dispositivos reais pendentes |
| Globo 3D, relevo, rotação, overlays, fallback e limpeza | `public/app.js`; contrato do renderizador | Parcial — engine presente; malha fixa 256×160 e textura fixa 2048×1024, sem LOD/tiles adaptativos no globo |
| Progressão de detalhe e texturas no 2D | `public/app.js`; contrato do renderizador | Parcial — oito estágios e sete níveis; detalhes finos locais são procedurais/transitórios |
| Seeds determinísticas e modulares | `src/index.js`, `public/world-generator.worker.js`; testes de seeds | Conforme estaticamente; paridade/runtime nativo pendentes |
| Prévia, aprovação, expiração e regeneração | rotas de geração em `src/index.js`; migration 0029; testes de preview | Conforme estaticamente; concorrência D1 real pendente |
| Geografia, polígonos, hierarquia e não sobreposição | engine de geometria; testes de geometria/overlap | Conforme estaticamente; validação de dados reais pendente |
| Edição geográfica e bloqueios administrativos | rotas de edição; change sets; locks; testes dedicados | Conforme estaticamente; atomicidade e disputa D1 real pendentes |
| Cidades, vilas e assentamentos | `world_settlements`, editor e testes | Conforme estaticamente; integração visual pendente |
| Clima, estações, hemisférios, precipitação, umidade e correntes | `HYLEX-PLANETARY-CLIMATE-V1.md`; Worker/servidor; testes | Conforme como modelo procedural heurístico; não é simulação meteorológica física completa |
| Biomas e métricas ambientais | rotas/cálculo de métricas; testes de clima/bioma | Conforme estaticamente; execução nativa pendente |
| Ecossistemas e BioMend | `world_biomend_jobs`, `world_biomend_findings`; migration 0031; testes | Conforme estaticamente; jobs, retomada e idempotência em D1 real pendentes |
| Povos/raças independentes de países e cidades | gerador e testes cross-border/population | Conforme estaticamente |
| Culturas e civilizações com associação opcional | gerador, rotas e testes de civilizações | Conforme estaticamente |
| Regiões especiais transfronteiriças | módulo `special_regions`, documentação e testes | Conforme estaticamente; efeitos mecânicos não são aplicados automaticamente |
| Visibilidade e privacidade em camadas | serializadores e testes de contrato | Parcial — corrigidos vazamentos encontrados no GET principal de mapas; cobertura runtime de todos os endpoints ainda não comprovada |
| Papéis, permissões, locks, auditoria e snapshots | guard central, locks, change sets e testes | Conforme estaticamente; concorrência e transações D1 reais pendentes |
| Migrations, compatibilidade e persistência | 31 migrations e testes SQLite | Parcial — scripts integrados, mas ainda não executados com Node/Python nativos nem D1 |
| Responsividade, acessibilidade, estados e experiência visual | frontend e documentação | Não comprovado sem navegador/dispositivos |

### Achados e correções incorporados
1. **Alta — privacidade da API pública:** serializers por papel passaram a remover metadados internos de mapas, notas administrativas de territórios e IDs internos de personagens associados a marcadores. Regressões adicionadas em `world-visibility-contract.test.cjs`.
2. **Alta — edição concorrente:** aquisição obrigatória, renovação e titularidade de locks, além da exigência de lock próprio para reversões; testes específicos adicionados.
3. **Média — cobertura de testes:** três testes Python/SQLite antes fora do fluxo npm agora são executados por `test:sqlite`; `test:all` reúne as duas suítes.
4. **Média — cobertura de rotas protegidas:** matriz de rotas de criação/geração ampliada para exercitar resolução de `map_id` e locks.
5. **Limitação de produto registrada:** o globo ainda usa malha e texturas de resolução fixa; o LOD progressivo descrito para 2D não equivale a LOD/streaming do globo. Não foi mascarado como requisito concluído.
6. **Limitação de persistência registrada:** localidades/ruas/construções de detalhe fino geradas localmente no 2D são transitórias até serem cadastradas/persistidas.
7. **Limitação de simulação registrada:** clima é heurístico; efeitos de regiões especiais são metadados propostos e exigem aprovação/implementação mecânica.

### Pendências exclusivas da Etapa 12
- Executar `npm run test:all` com Node e Python nativos e corrigir falhas reais.
- Aplicar as migrations acumuladas, em ordem e após backup/ambiente de teste, e validar D1.
- Testar Worker real, APIs, preview/aprovação, geração, jobs BioMend, retomada e concorrência/locks.
- Testar fluxos Mestre/jogador e privacidade ponta a ponta.
- Inspecionar visualmente 2D, globo, LOD percebido, UV/costuras/polos, relevo, texturas, camadas, zoom, gestos, fullscreen, fallback, responsividade e desempenho móvel.
- Registrar qualquer divergência real e gerar pacote final após as correções.

**Conclusão da Etapa 11:** a comparação remota dos requisitos com o repositório, a classificação dos itens, a correção dos defeitos estáticos identificados e a documentação das limitações foram concluídas. A Etapa 12 continua obrigatória para validar runtime, banco, navegador e aparência real. Esta conclusão não autoriza merge, deploy, publicação nem aplicação antecipada de migrations.
