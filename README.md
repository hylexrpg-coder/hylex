# Hylex Verse RPG Manager — v0.25.2

## v0.25.2 — Auditoria da Etapa 11 (em andamento)
- Corrige jobs BioMend vazios e inicialização concorrente.
- Sanitiza dados `hinted` de entidades, ecologia, recursos, recompensas e descobertas.
- Impede sobreposição/contensão de territórios e respeita locks/auditoria em operações geográficas.
- Preserva contenção dos territórios ao editar fronteiras continentais e evita sobreposição entre continentes irmãos.
- Corrige seeds de lore: escopo por continente+território e revisões aplicadas também a assentamentos, povos, civilizações, ecologia, culturas e descobertas.
- Alinha dependências de módulos na interface, servidor e Worker.
- Gera povos e culturas transregionais sem vínculo obrigatório a país/civilização.
- Gera regiões especiais com seed própria e mostra as camadas de lore na prévia antes da aprovação.
- A aprovação confere fingerprint do lore e recupera prévias/mundos parciais quando um lote D1 falha.
- Agrega populações, culturas e regiões especiais no mapa-múndi; descobertas `hinted` aparecem como pistas.
- A suíte estática lista 17 testes CJS; foram feitas verificações sintáticas e harnesses V8 isolados, não execução Node nativo.
- Nenhuma migration aplicada; nenhuma ação local solicitada; sem merge, deploy ou workflow.

## v0.25.1 — Correções de validação e preparação das Etapas 10–12
- Documenta a convenção canônica de coordenadas normalizadas para pontos e polígonos geográficos.
- Corrige o padrão de teste dos três presets de densidade do globo.
- Inclui os contratos de geração e geometria física no comando `npm run test:static`.
- Registra as Etapas 11 (auditoria integral de requisitos versus código) e 12 (aplicação local e validação prática final).
- Nenhuma migration foi aplicada e nenhuma implantação foi realizada.

## v0.16.3 — Hylex Maps: audit final, map-tree integrity and honest generation progress (Etapa 1)

- Map deletion now removes the selected map and all descendants instead of orphaning subordinate maps.
- Active edit locks on any map in the descendant tree block deletion; lock conflicts return HTTP 423.
- Deletion and its immutable audit record are committed in the same D1 batch.
- The Master interface now exposes a deliberate map-deletion control with typed-name confirmation.
- Generation messaging distinguishes local preparation from server validation and persistence; local progress remains monotonic and never claims 100% before the server confirms saving.
- The current canvas-based sphere is accurately labeled “Globo ortográfico”; it is not represented as an existing 3D engine.
- Added a renderer data contract for the future 3D engine without changing the existing spatial storage model.
- Updated cache-busting versions for the app, styles and generator Worker.
- No new migration is required.

## v0.16.0 — HYLEX WORLD: Exploration Persistence & Journal (Etapa 9)

- Introduz `world_exploration_progress`, consolidando por personagem e descoberta o estado, tentativas, sucessos, resultados parciais, falhas, método e último teste.
- Cada tentativa continua registrada integralmente em `world_exploration_attempts`; a nova tabela é um resumo persistente e não substitui o histórico bruto.
- O progresso é associado ao proprietário do personagem, inclusive quando um Mestre registra a tentativa usando uma ficha de Cena.
- O endpoint de mapas carrega o diário de exploração: jogadores recebem somente o progresso dos próprios personagens; Mestres recebem a visão consolidada do mapa com personagem e jogador.
- A interface exibe o Diário de exploração por personagem e mantém o histórico de tentativas, coletas e recompensas.
- Diagnóstico de tabelas obrigatórias atualizado. Migration `0028_world_exploration_progress.sql`, após a 0027.
- Nenhum mundo, descoberta, personagem ou tentativa anterior é apagado; registros antigos permanecem disponíveis no histórico bruto.

### Limites da Etapa 9

- O estado global `world_discoveries.status` continua representando a descoberta no mundo compartilhado, conforme a mecânica anterior. O diário individual registra quem participou e o resultado de cada personagem.
- A etapa não executa viagens automáticas, deslocamento de personagens, fog-of-war por coordenada nem simulação contínua em segundo plano.


## v0.15.0 — HYLEX MAPS: globo ortográfico com relevo projetado (legado Canvas 2D)

- O globo legado usa D3 `geoOrthographic` para projetar a esfera e suas feições no Canvas 2D; o relevo é um efeito visual em coordenadas projetadas, sem deslocamento de vértices 3D.
- Sombreamento direcional por gradiente de elevação diferencia encostas, planaltos, cadeias montanhosas e áreas altas; as cores acompanham faixas de altitude.
- A densidade da amostragem visual varia com a escala do globo; isso não constitui LOD de geometria 3D.
- A aproximação visual amostra o raster físico salvo do mundo (v7/v8); mundos sem raster compatível usam relevo procedural determinístico como fallback visual.
- O recorte geográfico mantém o relevo desenhado dentro da superfície continental projetada; fronteiras, biomas, culturas, populações e regiões especiais continuam em camadas superiores.
- Cumes e vegetação permanecem como detalhes cartográficos complementares, não como substitutos do relevo.
- Nenhuma migration D1 necessária; mundos e rasters existentes são preservados.

### Correção de nomenclatura registrada na auditoria v0.16.3

A implementação v0.15.0 não utiliza uma engine 3D, WebGL, Three.js, malha esférica de GPU ou câmera em perspectiva. O código utiliza Canvas 2D + D3 `geoOrthographic`; o deslocamento de relevo ocorre nas coordenadas 2D já projetadas. Portanto, a designação histórica “3D” e a expressão “malha esférica de elevação” eram imprecisas e ficam corrigidas. A verdadeira engine 3D permanece como a Etapa 2.

### Limites da Etapa 8

- O relevo é desenhado em espaço de tela sobre o Canvas 2D; não existe malha geométrica 3D nem simulação física de erosão, tectônica ou colisão de placas.
- A qualidade depende da resolução do raster físico armazenado; o fallback procedural é determinístico, mas não altera nem persiste a geografia do mundo.
- O mapa 2D mantém seu próprio motor de textura/LOD; o globo legado também continua sendo Canvas 2D com projeção ortográfica.

## v0.14.0 — HYLEX WORLD: Special Regions v1 (Etapa 7)

- Introduz `world_special_regions`, camada independente para anomalias, regiões amaldiçoadas, territórios divinos/demoníacos, distorções espaciais, sobreposições dimensionais, zonas proibidas, fenômenos temporais, áreas sagradas/corrompidas e leis físicas alteradas.
- Cada área especial armazena polígono próprio, escala de efeito, intensidade, perigo, condições de entrada, regras locais (`rules_json`), efeitos (`effects_json`) e visibilidade.
- Áreas especiais podem atravessar fronteiras políticas e se sobrepor a biomas, culturas e populações.
- Hylex Maps renderiza a camada em mapa 2D, mapa ilustrado e globo D3; controle independente para exibir/ocultar a camada.
- Mestre pode criar, editar e excluir regiões especiais; jogadores recebem apenas conteúdo público ou pistas anonimizadas.
- A partir da auditoria da Etapa 11, regiões especiais também podem ser geradas proceduralmente por seed independente, pré-visualizadas e aprovadas junto com o mundo.
- Migration `0027_world_special_regions.sql`, após a 0026. Nenhum mundo existente é regenerado.

### Limites da v0.14.0

- Regras e efeitos são metadados configuráveis e documentados para o Mestre; a geração cria descrições e sinais ambientais, mas não executa automaticamente modificadores em personagens, combate ou física do motor de jogo.
- A geração especial é probabilística por seed e pode resultar em zero regiões em um continente; o Mestre pode regenerar o módulo ou cadastrar áreas manualmente.

## v0.13.0 — HYLEX WORLD: Civilizations & Cultural Regions v1 (Etapa 6)

- Civilizações geradas recebem áreas de influência cultural próprias, com polígonos que não representam soberania nem repetem fronteiras políticas.
- Áreas culturais guardam identidade, idioma, religião, tradições, alcance e visibilidade; podem ser locais, regionais, transregionais ou diásporas.
- Camada cultural com preenchimento violeta e contorno tracejado no mapa 2D e no globo D3.
- Mestre pode cadastrar, editar e excluir áreas; jogador recebe somente áreas públicas ou pistas anonimizadas.
- Migration `0026_world_cultural_regions.sql`, após a 0025. Mundos antigos são preservados.


## v0.12.0 — HYLEX WORLD ENGINE: Peoples & Population Distribution v1 (Etapa 5)

- Adiciona uma camada persistente de distribuição de povos, raças e sub-raças independente de cidades, assentamentos e controle político.
- Cada grupo possui tipo de presença (originária, maioria, minoria, diáspora, nômade, sazonal ou isolada), estimativa populacional, participação regional, centro espacial, raio de influência e visibilidade.
- A geração procedural consulta o catálogo ativo `race_subraces`; a escolha da população principal recebe ponderação heurística por compatibilidade com o bioma, e grupos secundários representam minorias e diásporas.
- As coordenadas de concentração permanecem dentro do polígono do território; as áreas de influência podem se sobrepor, permitindo minorias e diásporas coexistirem com a população predominante.
- Hylex Maps ganha camada visual de povos no mapa 2D e no globo D3, com botão para ligar/desligar. A seção Vida e conhecimento do mundo lista, cria, edita e remove distribuições.
- Jogadores recebem somente grupos públicos ou pistas anonimizadas; dados ocultos e secretos permanecem exclusivos dos Mestres.
- Nova migration `0025_world_population_distribution.sql`; aplicar depois de `0024_repair_missing_world_admin_tables.sql`.
- Mundos já existentes não são alterados automaticamente. O Mestre pode gerar conteúdo nos territórios vazios ou cadastrar/editar as distribuições manualmente.

### Limites da v0.12.0

- A adequação ambiental e a distribuição populacional são heurísticas narrativas, não uma simulação demográfica, genética ou antropológica científica.
- O raio de influência é uma representação cartográfica aproximada; não equivale a uma fronteira política ou território exclusivo. Grupos podem coexistir e se sobrepor.
- A geração usa o catálogo ativo de raças/sub-raças disponível no banco no momento da criação. Novas raças adicionadas ao catálogo serão consideradas nas próximas gerações, sem reescrever os mundos existentes.

## v0.11.0 — HYLEX WORLD ENGINE: Biome Engine v1 (Etapa 4)

- Adiciona classificação ecológica por célula, combinando temperatura, umidade, precipitação, altitude, inclinação, forma do relevo, sazonalidade e zona climática.
- Separa clima de bioma: uma mesma zona climática pode conter florestas, campos, savanas, desertos, áreas úmidas, tundra e ambientes alpinos conforme as condições locais.
- Introduz 20 classes terrestres e uma classe oceânica, com raster compacto `biomeRaster` na mesma resolução do terreno.
- Gera manchas ecológicas contíguas com códigos, nomes, cores, área em células, centro e geometria generalizada; manchas pequenas preservam contornos por célula.
- A seleção dos biomas macro e territoriais passa a consultar a distribuição do raster, reduzindo a escolha aleatória desconectada do clima local.
- Preserva as opções `natural`, `varied` e `fantastic` e os presets especiais/místicos já existentes; a arquitetura de overlays mágicos independentes permanece como evolução futura.
- Os novos campos são opcionais no envelope físico v8; mundos antigos continuam legíveis e não são regenerados automaticamente.
- Nenhuma migration D1, tabela ou coluna nova.

### Limites da v0.11.0

- O modelo é uma classificação procedural heurística, não uma simulação ecológica científica. A vegetação, fauna, sucessão ecológica, incêndios e dinâmica populacional ainda não são simulados.
- A camada raster é a fonte de maior detalhe. A geometria de manchas muito grandes usa envelope generalizado para manter o payload compacto; manchas pequenas mantêm contornos de células.
- A visualização específica de cada código de bioma no Hylex Maps será integrada/refinada em etapa cartográfica posterior; esta etapa gera e persiste os dados.

## v0.9.0 — HYLEX WORLD ENGINE: relevo e geografia física

- Introduz hierarquia geográfica persistente independente da câmera: planeta → continente → país/reino → região geográfica → área local.
- Cada país recebe regiões nomeadas como vales, serras, bosques, baixadas, costas, chapadas, pântanos, campinas e passagens; cada região pode conter pequenas áreas locais como clareiras, enseadas, lagos, colinas e cânions.
- As divisões são determinísticas pela semente e geradas dentro do polígono-pai. A quantidade é limitada por nível para controlar o tamanho do payload e preparar execução em tarefas menores.
- A área estimada considera a extensão física declarada do mundo, permitindo aumentar a subdivisão quando a escala planetária cresce, sem ampliar automaticamente as dimensões absolutas das regiões.
- A hierarquia completa é armazenada no `region_data_json` do mapa continental, sem nova tabela ou migration D1. O mapa raiz registra a versão do modelo e os totais gerados.
- O Hylex Maps informa no resultado da geração quantas regiões geográficas e áreas locais foram criadas. A exibição cartográfica dessas novas camadas será refinada nas próximas etapas.
- A malha física continua na versão 8; mundos v7/v8 existentes não são regenerados nem alterados.

### Limites da v0.8.0

- As áreas estimadas são heurísticas baseadas na geometria latitude/longitude e na extensão declarada, não levantamentos geodésicos de precisão.
- As regiões geográficas são divisões naturais/cartográficas, não províncias ou distritos políticos. A organização administrativa e as populações raciais serão implementadas em etapas próprias.
- A subdivisão possui limites por pai para manter a geração e o envio ao servidor dentro de um orçamento previsível. A geração durável em lotes/checkpoints será aprofundada em etapa posterior.

## v0.7.0 — HYLEX WORLD ENGINE: geração geológica, hidrológica e climática

- Substituído o gerador radial de continentes por um modelo procedural tectônico-inspirado, determinístico pela semente, com placas distribuídas sobre coordenadas esféricas, velocidades, limites convergentes/divergentes e campos de elevação em múltiplas frequências.
- Classificação de crosta continental/oceânica e formação de massas continentais, fragmentos insulares e arcos vulcânicos. A emenda cartográfica é posicionada em coluna de baixa cobertura terrestre e os extremos polares são mantidos como calotas oceânicas no raster 2D, evitando polígonos que atravessam o mapa.
- Relevo contínuo em raster esférico latitude/longitude, com suavização e três passagens de erosão térmica simplificada. Não é uma simulação tectônica ou geológica física exata.
- Hidrologia derivada do relevo: Priority-Flood para resolver depressões, direção de fluxo a jusante, acumulação de contribuição, redes fluviais, bacias fechadas e lagos.
- Clima simplificado derivado de latitude, altitude, proximidade da costa, ventos zonais aproximados e transporte de umidade; inclui precipitação e sombras de chuva orográficas. Os 26 modelos de bioma existentes são selecionados a partir de temperatura, umidade e altitude, preservando as opções natural/variada/fantástica e os efeitos fantásticos do Hylex.
- Países gerados por preenchimento multi-origem das células terrestres, com regiões contíguas e cobertura administrativa do polígono-pai. Ilhas interiores a lagos não são duplicadas como países sobrepostos. A validação de interseções usa rejeição rápida por caixas delimitadoras antes de comparar arestas, acelerando arquipélagos densos sem relaxar a precisão. Pontos sugeridos para assentamentos consideram altitude, umidade e precipitação.
- Novo `public/world-generator.worker.js`: o cálculo em oito fases ocorre em Web Worker no navegador, com progresso visível e sem bloquear a interface. O mesmo resultado pré-calculado é validado no servidor antes de prévia ou persistência.
- O renderizador do Hylex Maps passa a reutilizar as feições físicas da versão 8 (rios, lagos, montanhas e florestas), em vez de gerar uma segunda rede aleatória. O globo e o mapa 2D consomem a mesma fonte geográfica salva em `world_maps.region_data_json`.
- A API de prévia e salvamento exige o resultado preparado pelo Web Worker, evitando executar a simulação inteira dentro de uma requisição do Cloudflare Worker.
- Compatibilidade de leitura preservada para geografia física v7 dos mundos existentes. Novos mundos usam `HYLEX-WORLD-ENGINE-9`; mundos anteriores não são reprocessados nem alterados. A camada climática v1 acrescenta amplitude sazonal e zonas climáticas compactadas ao payload físico v8, sem exigir migração.
- Nenhuma migration, tabela, coluna, rota ou binding D1 novo.

### Limites conhecidos da v0.7.0

- A malha física é um raster latitude/longitude avaliado em vetores unitários da esfera; não é uma icosfera geodésica nem um modelo S2.
- Tectônica, erosão térmica e circulação atmosférica são aproximações determinísticas orientadas à geração de mundos, não simulações científicas exatas.
- As divisões provinciais/distritais, ruas e edifícios de zoom continuam sendo camadas cartográficas procedurais do visualizador. Esta versão não persiste cada construção ou cada tile urbano no D1, e ainda não executa A* de custo de terreno para cada estrada.
- O Web Worker roda no navegador. Se a página ou navegador for fechado, a geração em andamento é encerrada; ainda não há fila durável ou retomada de geração em segundo plano no servidor.

## v0.6.6 — Hylex Maps: geografia procedural hierárquica e zoom profundo

- Geração de continentes independentes, arquipélagos e ilhas com colocação determinística por semente; massas terrestres não se sobrepõem.
- Divisão interna dos continentes em países por células Voronoi recortadas à costa orgânica, preservando penínsulas, enseadas e a cobertura territorial.
- Camadas progressivas de cartografia: continentes/ilhas, países, estados/províncias, distritos, cidades/vilas/reinos, ruas/estradas, quarteirões e construções. Ilhas isoladas também entram na hierarquia de detalhes.
- Zoom máximo ampliado para 16.000%, com geração em lotes assíncronos para manter a navegação responsiva. Texturas regeneradas por área visível em oito níveis de resolução, com ruído e relevo próprios para cada escala.
- Símbolos, rótulos, fronteiras e linhas mantêm dimensões legíveis na tela durante o zoom; casas e quarteirões usam dimensões geográficas e ganham detalhe ao aproximar.
- Geração de camadas detalhadas é determinística pela semente e reaparece no mesmo local ao retornar à região. A cartografia procedural de estados, distritos, localidades, ruas e construções é visual e não cria entidades persistentes no D1; assentamentos e marcadores já cadastrados continuam vindo dos dados do Hylex World.
- Nenhuma tabela, coluna, rota ou migration D1 nova.

## v0.6.5 — Correção de geometrias no Hylex Maps

- Corrigida a falha `poly.map is not a function` no caminho de conversão para D3 Geo.
- Polígonos são normalizados e validados antes da conversão, aceitando o formato interno Hylex (`{x, y}`) e anéis GeoJSON.
- Geometrias malformadas ou legadas são ignoradas com segurança, evitando que um único registro inválido interrompa o globo.
- Nenhuma migration, tabela, coluna ou rota nova.

## v0.6.4 — Hylex Maps: exploração imersiva e relevo multiescala

- Visualizador cartográfico Canvas com navegação por arraste, roda do mouse, duplo clique e gesto de pinça em telas sensíveis ao toque.
- Modo de tela cheia com redimensionamento automático e botão para enquadrar novamente o mapa.
- Terreno procedural gerado em cinco resoluções progressivas conforme o zoom, em lotes por frame para manter a interface responsiva.
- Costas detalhadas, relevo com ruído fractal em múltiplas frequências, zonas de umidade, rios que partem de áreas elevadas em direção à costa, lagos, símbolos de montanha, vegetação e estradas entre assentamentos próximos.
- Marcadores e nomes de assentamentos, entidades, redes rúnicas e descobertas usam os registros já armazenados no Hylex World, respeitando as permissões retornadas pela API.
- Modo globo com projeção ortográfica D3 Geo, rotação por arraste, zoom, grade geográfica, relevo cartográfico, rios, lagos, vegetação, montanhas e marcadores na face visível.
- D3 é carregado sob demanda a partir do CDN jsDelivr somente quando o modo Globo ortográfico é aberto. O mapa 2D não depende dessa biblioteca e permanece disponível sem ela.
- Sem novas rotas, tabelas ou migrations D1.

## v0.6.3 — Cartografia procedural ilustrada

- Mapa vetorial com textura cartográfica de papel, relevo estilizado, cadeias de montanhas, florestas, rios, curvas topográficas e oceanos com linhas de corrente.
- Detalhes gerados deterministicamente pela semente do mundo e recortados aos polígonos reais de continentes/territórios.
- Fronteiras e biomas permanecem como camadas vetoriais independentes, com rótulos e marcadores sobrepostos.
- Nenhuma migration D1 necessária.

## v0.6.2 — Geração geográfica sem sobreposição e escalas astronômicas
- A geração usa partições Voronoi recortadas por uma fronteira comum para dividir o mapa em regiões irmãs sem sobreposição; territórios internos também são particionados dentro da área de cada região.
- Corrigido o fallback geométrico que podia criar polígonos fora da fronteira e sobrepor divisões vizinhas.
- Escalas reorganizadas: Planeta Pequeno, Planeta, Planeta Grande, Estrela Pequena, Estrela, Estrela Gigante e Sistema Solar.
- A extensão e unidade sugeridas acompanham a escala selecionada, permanecendo editáveis.
- Semente gerada automaticamente com botão para aleatorizar outra; prévia e geração completa usam a mesma semente exibida.
- Não exige migration de banco. Mundos já gerados não são alterados.

## v0.6.1 — Correção de tabelas pendentes no D1
- Adicionada migration idempotente `0024_repair_missing_world_admin_tables.sql` para recuperar `world_ecology_history`, `world_exploration_attempts`, `hv_admin_edit_locks` e `hv_admin_change_sets` quando ausentes no banco consultado pelo Worker.
- Inclui os índices relacionados e recria triggers de imutabilidade/auditoria ausentes. Não apaga nem substitui dados existentes.
- Executar a migration 0024 uma única vez após confirmar o banco D1 correto. Não repetir 0021 ou 0023.


## v0.6.0 — Administração compartilhada, controle de edição e reversão segura
- Administração da plataforma compartilhada por até três Mestres ativos, mantendo a função Mestre separada dos cargos do RPG. O Mestre ativo mais antigo é migrado como responsável principal; contas suspensas permanecem suspensas e, se existirem mais de três Mestres ativos antigos, somente os três mais antigos continuam ativos.
- Cadastro, suspensão, reativação e remoção de Mestres; somente o responsável principal pode alterar a equipe administrativa. O responsável principal não pode ser removido nem suspenso.
- Reservas temporárias de edição para cargos, mapas e contas, com expiração automática de 12 minutos e bloqueio de gravações concorrentes nos fluxos protegidos.
- Snapshots de mudanças para edição de cargos, permissões e metadados de mapas, com reversão condicionada à comparação exata do estado atual. A gravação do dado, auditoria e snapshot ocorre na mesma transação D1. Alterações conflitantes são bloqueadas.
- Auditoria continua preservando os registros anteriores e passa a exibir snapshots reversíveis. Ações financeiras, recompensas, alterações de contas e mudanças estruturais do mundo não são revertidas automaticamente.
- Painel “Mestres e acesso” adicionado à Administração. Migration `0023_shared_master_admin_audit.sql`; executar uma única vez após a 0022.

## v0.5.0 — Hylex World: política, guerras e simulação temporal
- Relações diplomáticas evoluem por ciclo: alianças e comércio tendem a reduzir tensão sob estabilidade; rivalidades e hostilidades podem escalar; relações instáveis podem mudar de rivalidade para hostilidade. Mudanças importantes geram eventos auditáveis.
- Guerras suportam várias frentes simultâneas. Cada ciclo considera poder militar, moral, abastecimento, estabilidade, intensidade e um fator determinístico por semente para atualizar pressão, avanço e resultado.
- Conquistas atualizam controle territorial, histórico, eventos e visibilidade. Conflitos degradam segurança, criminalidade e economia local; retirar o último ponto ativo de uma região permite recuperação gradual.
- Relógio por mapa com pausa, avanço manual e modo automático; dias por ciclo de 1 a 365 e intervalos configuráveis a partir de 15 minutos. Cada ciclo registra resumo, falhas, territórios capturados, regiões afetadas e relações recalculadas.
- Processamento automático acionado pelo Cron do Worker, limitado a cinco mundos por execução para distribuir carga. O modo automático só começa quando um Mestre o ativa no mapa.
- Migration `0022_world_politics_wars_simulation.sql` cria relógio, estatísticas de civilizações, relações políticas, guerras, frentes, controle territorial, histórico, eventos e ciclos. Execute uma única vez após a 0021.

## v0.4.0 — Hylex World: economia, ecologia, exploração e recompensas
- Economia por território com indicadores de prosperidade, alimento, disponibilidade de recursos, infraestrutura, comércio, crime, estabilidade e índice de preços regionais (ainda não conectado a preços de lojas/transações).
- Estoques de recursos ligados a biomas e regiões, com abundância, dificuldade de coleta, valor unitário, visibilidade e regeneração configurável.
- Coleta de recursos vinculada aos atributos reais de Força, Percepção e Inteligência da ficha de Cena; itens coletados entram no inventário do personagem. O resultado do d100 é informado a partir da rolagem utilizada na mesa.
- Perfis ecológicos de espécies com população estimada, comportamento, habitat, domesticação, reprodução e tendência populacional.
- Ciclo ecológico manual controlado pelo Mestre: calcula crescimento, estabilidade ou declínio a partir de fertilidade do bioma, segurança alimentar, recursos disponíveis e taxa reprodutiva; o histórico fica registrado e só é visível ao Mestre.
- Encontros de criaturas, chefes, eventos sociais e ambientais, com resolução administrativa e registro do resultado.
- Recompensas vinculadas a descobertas, entidades e territórios; itens e moedas são entregues ao inventário/carteira de Fichas. Recompensas únicas têm reserva idempotente por personagem.
- Condições de recompensa aceitam atributos mínimos, descobertas obrigatórias, itens exigidos e dificuldade mínima de encontro. Desbloqueios e recompensas personalizadas ficam pendentes para tratamento pelo Mestre até serem conectados a sistemas específicos.
- Histórico de coleta, exploração, entrega de recompensas e simulação; recursos/recompensas podem ser arquivados sem apagar o histórico. Dados privados do Mestre permanecem filtrados da API pública.
- Migration 0021 adiciona economia, estoques, coletas, perfis e histórico ecológico, encontros, recompensas e tentativas de exploração. Execute uma única vez após a 0020.

Plataforma Hylex Verse com modos Cena e Card independentes, contas de usuário, cargos centrais, permissões, HAREX BANK e infraestrutura Cloudflare Workers + D1 + R2.

## v0.3.9 — Hylex World: civilizações, segredos e entidades vivas
- Geração procedural de povos, civilizações, assentamentos e locais ocultos por território.
- Cidades superficiais disfarçadas, cidades subterrâneas e redes de runas pareadas com requisitos de ativação.
- Descobertas com testes de observação, investigação e magia, condições e recompensas. A revelação de dados secretos é controlada pelo Mestre.
- Criaturas e chefes com personalidade, comportamento, ameaça, ciclo de vida e recompensa condicional; a Fênix possui cinco etapas configuradas e avanço manual auditado.
- Projeções de API distintas para Mestre e jogador, preservando informações ocultas mesmo quando o mapa recebe zoom.
- Painel administrativo para civilizações, assentamentos, redes, entidades e descobertas.
- Migration 0020 adiciona as tabelas de conteúdo procedural. Execute uma única vez após a migration 0019.

## v0.3.8 — Hylex World: biomas procedurais
- Biblioteca integrada de biomas naturais, extremos, fantásticos, místicos, anômalos e lendários.
- Geração determinística de mosaicos ecológicos em camadas macro e territorial, com formas vetoriais próprias.
- Configuração da diversidade: natural, variada ou fantástica.
- Escalas ecológicas independentes para ecossistema, vegetação e fauna; atributos de clima, fertilidade, magia e perigo.
- Visibilidade separada em público, sinais visíveis, oculto e secreto; biomas ocultos/secretos não são enviados a jogadores, e pistas podem revelar o nível de perigo sem revelar a identidade do bioma.
- Painel de biomas no atlas, com consulta de flora, fauna, recursos e notas exclusivas dos Mestres; criação, edição e remoção manual.
- Botão para preencher biomas de mundos anteriores à v0.3.8 sem sobrescrever territórios já preenchidos.
- Migration 0019 cria a tabela `world_map_biomes`; execute uma única vez depois da 0018.

## v0.3.7 — Hylex World: gerador procedural inicial
- Assistente automático de criação de mundos com escala, extensão física, composição geográfica, densidade e semente.
- Pré-visualização vetorial reproduzível e geração persistente de grandes regiões e divisões territoriais.
- Navegação entre mundo, grandes regiões e submapas; zoom vetorial básico.
- Cadastro de regiões sem coordenadas manuais e posicionamento de pontos de interesse por clique no mapa.
- Compatibilidade mantida com mapas ilustrados existentes. Nenhuma migration D1 necessária.

## v0.3.6 — Organização da plataforma
- Navegação reorganizada por finalidade: RPG de Fichas, RPG de Cards, Mundo e Mapas, Comunidade, Preferências e Administração.
- Mundo e Mapas disponível nos dois modos sem forçar a troca entre Fichas e Cards.
- Tela inicial organizada por áreas e administração restrita às permissões de Mestre.
- Preservadas rotas, APIs, permissões e dados existentes. Nenhuma migration D1 necessária.

## v0.3.4 — Gedo, Ficheiro, organizações e auditoria
- Fluxo completo de pedidos de fichas Card, fila do Ficheiro, aprovação e acesso temporário.
- Fila do Gedo com aceite e entrega; preço da ficha é definido pelo Ficheiro. A cobrança do comprador e o pagamento do Gedo acontecem somente na entrega.
- Pagamentos por tarefa configuráveis pelo Mestre. Os valores começam em zero e não presumem uma remuneração.
- Biblioteca de fichas de Cena independente, com edição, atributos estruturados, observações numeradas, tags, imagem e vínculo com vários personagens.
- Líderes e Vice-líderes gerenciam equipes dentro da modalidade/organização permitida; Cena e Card têm organizações separadas.
- Edição de cargos e permissões com histórico na Auditoria.
- Migration 0018 adiciona as estruturas novas e atualiza os diagnósticos.

## Atualização do D1
Execute `migrations/0018_gedo_scene_sheets_teams.sql` uma única vez, depois de confirmar que 0001 a 0017 já foram aplicadas. Não execute novamente depois de aplicada.

## Stack e preservação
- Cloudflare Workers: API e autenticação.
- Cloudflare D1: contas, fichas, pedidos, equipes, carteiras e auditoria.
- Cloudflare R2: mídia privada via binding `MEDIA`.
- Preserve o `wrangler.toml` real, o `database_id`, secrets e binding `MEDIA` da sua conta. Não substitua por snippets genéricos.

## Importante sobre remuneração
Os pagamentos por tarefa são configuráveis em **Cargos e permissões → Recompensas de produção**. Gedo só recebe ao concluir uma entrega; Ficheiro recebe ao publicar uma ficha. Os valores iniciais são zero até o Mestre definir os pagamentos.

## v0.13.0 — Civilizações e regiões culturais

A Etapa 6 acrescenta áreas de influência cultural que não são fronteiras políticas. Uma área cultural pode atravessar territórios, representar diásporas ou coexistir com outras culturas. Cada registro pode guardar idioma, religião, tradições, alcance e visibilidade. A camada é desenhada no mapa 2D e no globo; registros ocultos/secretos não são enviados aos jogadores.

A geração procedural associa uma área cultural a civilizações geradas em novos territórios. O Mestre também pode cadastrar, editar e remover áreas manualmente. A atualização requer a migration `0026_world_cultural_regions.sql` depois da `0025_world_population_distribution.sql`.
