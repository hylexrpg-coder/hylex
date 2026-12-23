# Etapa 11 — Auditoria integral de requisitos versus código
**Estado:** EM ANDAMENTO — segunda passada, com correção de privacidade  
**Versão de trabalho:** 0.25.3  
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
| Visibilidade `hinted` — localização | Mapeamentos de populações, assentamentos, regiões culturais/especiais, descobertas, entidades e nós rúnicos em `src/index.js` | Divergente — corrigido em 0.25.3 | Coordenadas, raios, polígonos e posições de nós eram entregues nos payloads mesmo para pistas. |
| Regiões especiais | `src/index.js`, `tests/world-special-regions.test.cjs`, documentação atualizada | Conforme estaticamente | Seed independente, geração, preview, persistência e camada existem; efeitos mecânicos automáticos não estão comprovados e permanecem metadados configuráveis. |
| Globo e LOD | `public/app.js`, Worker, contrato do renderizador | Parcial | Há renderização 3D, mas o contrato aponta malha/textura de dimensões fixas e ausência de streaming/LOD geográfico completo no globo. |
| Zoom e hierarquia detalhada | Contrato do renderizador e geração procedural | Parcial | Parte de ruas/construções/localidades é transitória/procedural no cliente, não uma camada geográfica canônica persistida. |
| Clima sazonal | documentação climática, Worker, testes climáticos | Conforme no contrato/código; runtime não comprovado | Modelo contempla quatro estações, inclinação axial, hemisférios e métricas físicas. |
| Privacidade global de todos os payloads | rotas e serializers | Parcial | Camadas principais foram examinadas, mas é necessária varredura completa de todas as rotas e cenários de descoberta. |

### Correção de privacidade aplicada em 0.25.3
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
3. Verificar locks em todas as mutações, expiração e conflito de edição.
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

A função `adminEditLockError` verifica a reserva de um alvo específico. A rota de edição de mapas e as operações de regiões geográficas consultam o lock `world_map`, mas vários CRUDs de camadas subordinadas (biomas, populações, regiões culturais/especiais, civilizações, assentamentos e outras entidades do mapa) não consultam o lock do mapa antes de gravar.

**Classificação: Parcial / Divergente.** O lock de mapa não garante, nesta versão, exclusividade integral de edição do conteúdo subordinado. Um Mestre pode reservar um mapa enquanto outro ainda consegue alterar determinadas camadas desse mapa por rotas próprias.

**Correção pendente:** ampliar a validação de lock para todas as mutações administrativas subordinadas, resolvendo e verificando o `map_id` antes de cada gravação; incluir testes estáticos cobrindo as rotas e preservar operações de jogadores que não sejam edição administrativa. Esta correção permanece dentro da Etapa 11.
