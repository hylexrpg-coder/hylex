# Hylex Verse RPG Manager — v0.7.0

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
- Compatibilidade de leitura preservada para geografia física v7 dos mundos existentes. Novos mundos usam `HYLEX-WORLD-ENGINE-8`; mundos anteriores não são reprocessados nem alterados.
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
- D3 é carregado sob demanda a partir do CDN jsDelivr somente quando o modo Globo 3D é aberto. O mapa 2D não depende dessa biblioteca e permanece disponível sem ela.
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
