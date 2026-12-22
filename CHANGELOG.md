# Changelog — Hylex Verse RPG Manager

## v0.12.0 — Etapa 5: Peoples & Population Distribution v1
- Nova tabela `world_population_regions` para distribuição espacial de povos, raças, sub-raças, maiorias, minorias, diásporas e populações nômades/sazonais.
- Geração procedural usa o catálogo ativo `race_subraces`, compatibilidade heurística com biomas e grupos secundários com centros/raios de influência próprios.
- API de leitura com filtragem de visibilidade e endpoints de criação, edição e remoção exclusivos do Mestre.
- Hylex Maps renderiza as concentrações no mapa 2D e no globo D3; botão `Povos` controla a camada.
- Migração `0025_world_population_distribution.sql`; mundos existentes permanecem intactos.


## v0.11.0 — Etapa 4: Biome Engine v1
- Classificação ecológica local por célula baseada em clima, sazonalidade, hidrologia indireta e relevo.
- Raster compacto com 20 classes terrestres e oceano; manchas contíguas e geometrias generalizadas.
- Biomas territoriais/macro consultam o raster climático para melhorar coerência ecológica.
- Validação de resolução, códigos e geometria de manchas no payload pré-calculado.
- Compatibilidade com envelope físico v8; nenhuma migration D1.


- Mantém o heightfield tectônico v8 e acrescenta camadas geomorfológicas derivadas por célula.
- Novo raster `slope`: inclinação local calculada a partir dos vizinhos do mapa de elevação.
- Novo raster `landform`: classificação em oceano, planície, planalto/colina, montanha, pico e depressão/vale baixo.
- Novo raster `erosion`: índice heurístico combinando declividade e acumulação de fluxo.
- Metadados físicos identificam `heightfield-geomorphology-v1`; estatísticas incluem resolução de terreno e classes.
- Worker e servidor mantêm paridade; validadores aceitam os novos rasters e continuam aceitando mapas v8 antigos sem essas camadas.
- Sem migração D1: os dados continuam no payload físico persistido do mapa.
- Limite: erosão é um proxy geomorfológico, não uma simulação sedimentológica; renderização de malha 3D deslocada e LOD ficam para etapa posterior do Hylex Maps.

# Changelog

## v0.8.0 — Arquitetura de escala geográfica

- Adicionada hierarquia persistente planeta → continente → país/reino → região geográfica → área local.
- Geração determinística de pequenas regiões naturais e áreas locais dentro de cada país, sem depender do zoom.
- Nomes geográficos variados e geometrias vinculadas ao polígono-pai.
- Estimativa de área ajustada à extensão física do mundo; mundos de maior escala podem receber subdivisões relativas adicionais sem alterar o tamanho absoluto pretendido dos lugares.
- Persistência da hierarquia em `world_maps.region_data_json`, sem migration.
- Validação de limites, polígonos e quantidade de subdivisões no servidor.
- Worker atualizado para cache v0.8.0; malha física v8 preservada.

## v0.7.0 — HYLEX WORLD ENGINE: nova base geográfica

- Substituído o gerador radial antigo por geração tectônico-inspirada, determinística, com placas em coordenadas esféricas, classificação de crosta, interação convergente/divergente e campos geológicos de múltiplas frequências.
- Continentes, fragmentos insulares e arcos vulcânicos são derivados do campo de elevação; emenda do mapa e extremos polares tratados para evitar polígonos continentais que atravessam o atlas.
- Relevo com suavização e erosão térmica simplificada. Hidrologia derivada do terreno via Priority-Flood, fluxo a jusante e acumulação para redes de rios, bacias fechadas e lagos.
- Clima aproximado por latitude, altitude, costa, ventos zonais, umidade transportada e chuva orográfica; biomas selecionados usando temperatura, umidade e altitude com os presets do Hylex.
- Divisões nacionais contíguas e cobertura administrativa integral dentro do polígono-pai; ilhas internas a lagos deixam de ser exportadas como polígonos sobrepostos. Pontos de assentamento consideram adequação básica de terreno e umidade.
- Novo Web Worker de navegador com oito fases e barra de progresso; a API valida o pacote gerado e não executa o cálculo planetário pesado dentro do Cloudflare Worker. Prévia e salvamento recebem exatamente a mesma geração determinística.
- Hylex Maps reutiliza a hidrografia e as feições físicas persistidas da versão 8. Leitor continua compatível com os dados físicos v7 dos mundos existentes.
- Sem migrations, tabelas, colunas, rotas ou bindings novos.
- Limites: raster latitude/longitude em coordenadas esféricas (não icosfera/S2); tectônica/clima são modelos aproximados; tiles e construções urbanos continuam procedurais no cliente e não persistidos individualmente; geração no navegador não é retomável após fechar a página.

## v0.6.6 — Hylex Maps: geografia procedural hierárquica e zoom profundo
- Continentes independentes, ilhas e arquipélagos são gerados com sementes determinísticas e sem sobreposição entre massas terrestres.
- Países são particionados dentro das costas orgânicas; testes verificam contenção e cobertura territorial superior a 97%.
- O explorador gera progressivamente estados/províncias, distritos, cidades/vilas/reinos, ruas, estradas, quarteirões e casas conforme o zoom se aproxima. Ilhas isoladas também recebem subdivisões cartográficas.
- Zoom máximo de 16.000%; símbolos, textos e fronteiras mantêm escala visual estável. O terreno é retexturizado para a área visível em oito níveis de resolução.
- Os detalhes gerados durante a exploração são cartografia procedural determinística, não objetos persistentes no D1. Dados reais de assentamentos e marcadores cadastrados seguem integrados.
- Nenhuma migration D1 necessária.

## v0.6.5 — Correção de geometrias no Hylex Maps
- Corrigido o erro `poly.map is not a function` ao transformar polígonos em GeoJSON para o globo D3.
- Adicionada normalização defensiva de polígonos Hylex e anéis GeoJSON, com descarte seguro de dados inválidos.
- Nenhuma alteração de banco de dados ou migration.

## v0.6.4 — Hylex Maps: exploração imersiva
- Novo visualizador cartográfico Canvas com navegação por arraste, scroll, duplo clique e pinça, além de tela cheia e ajuste automático de tamanho.
- Terreno em cinco níveis de resolução, gerado progressivamente conforme aproximação; ruído fractal multiescala, costas detalhadas, rios costeiros, lagos, montanhas, florestas e caminhos.
- Globo interativo com projeção ortográfica D3 Geo, rotação, zoom, grade, biomas, relevo estilizado e assentamentos.
- Marcadores reais reutilizam os dados já disponíveis no Hylex World; nenhum dado persistente novo é criado pelo renderizador.
- Sem alterações de banco ou migrations. D3 é solicitado ao CDN somente ao abrir o globo 3D.

## v0.6.3 — Cartografia procedural ilustrada

- Textura cartográfica vetorial com papel, relevo, montanhas, florestas, rios e oceanos estilizados.
- Camada de terreno recortada aos polígonos gerados, mantendo a geografia real do mundo e a reprodutibilidade por semente.
- Melhor contraste de nomes e fronteiras sobre o mapa ilustrado.
- Sem alterações no banco de dados.

## v0.6.2 — Geração geográfica sem sobreposição e escalas astronômicas
- Substituída a colocação independente de massas territoriais por células Voronoi recortadas por uma fronteira comum, impedindo que regiões irmãs se sobreponham.
- Divisões territoriais internas agora são calculadas dentro do polígono real da região-pai; removido o fallback que criava polígonos aleatórios fora dos limites.
- Escalas: Planeta Pequeno, Planeta, Planeta Grande, Estrela Pequena, Estrela, Estrela Gigante e Sistema Solar.
- Valores iniciais de extensão/unidade acompanham a escala, mas continuam editáveis.
- Semente automática com ação “Aleatorizar”. A prévia e a geração final compartilham a semente selecionada.
- Nenhuma migration necessária; mapas já existentes permanecem intactos.

## v0.6.1 — Correção de tabelas pendentes no D1
- Adicionada migration corretiva idempotente 0024 para recriar as quatro tabelas que o diagnóstico apontou como ausentes, além de índices e triggers essenciais.
- Nenhuma tabela existente é descartada; não repetir migrations 0021 ou 0023.

## v0.6.0 — Administração compartilhada
- Cadastro seguro de até três Mestres ativos, com responsável principal e gestão de acesso.
- Reservas de edição concorrente para cargos, mapas e contas.
- Histórico de snapshots para edição de cargos, permissões e metadados de mapas com reversão condicionada ao estado atual; gravações de cargo/permissões, auditoria e snapshot são atômicas.
- Auditoria e snapshots protegidos contra alteração/remoção; metadados de mapas podem ser revertidos sem sobrescrever alterações posteriores.
- Nova migration 0023.

## v0.5.0 — Hylex World: política, guerras e simulação temporal
- Relações políticas recalculam tensão ao longo dos ciclos. Alianças/comércio podem estabilizar; rivalidades/hostilidades podem aumentar tensão; cruzar limites pode alterar rivalidade para hostilidade. Mudanças de categoria geram eventos respeitando visibilidade das civilizações.
- Simulação de guerras com múltiplas frentes: força militar, moral, suprimentos, estabilidade, intensidade e variação determinística atualizam linhas de frente e podem resultar em conquista territorial.
- Conquista atualiza controlador, histórico e evento. Frentes afetam segurança, criminalidade e indicadores econômicos da região. Ao retirar o último ponto ativo regional, segurança e estabilidade começam a se recuperar.
- Calendário por mapa: pausado, manual ou automático; avanço manual de 1 a 365 dias; automático com intervalos configuráveis a partir de 15 minutos.
- Cada ciclo mantém reserva contra processamento duplicado, histórico de resultado e batch transacional. Falha em ciclo automático pausa aquele mundo para evitar repetição contínua.
- Cron de 15 minutos processa até cinco mundos vencidos por invocação; a rotina de fechamento diário do HAREX às 23:00 UTC permanece preservada.
- Migration `0022_world_politics_wars_simulation.sql` adiciona estado de simulação, estatísticas políticas, relações, guerras, frentes, controle territorial, histórico, eventos e ciclos.

## v0.4.0 — Hylex World: economia, ecologia, exploração e recompensas
- Economia regional derivada dos dados do território e biomas, com estoque persistente de recursos e regeneração manual controlada pelo Mestre.
- Coleta integrada ao inventário de Cena, com teste baseado nos atributos reais do personagem.
- Perfis ecológicos para espécies geradas pelos biomas; ciclo de população considera fertilidade, alimento, recursos e reprodução. O avanço é manual e auditado, sem calendário automático nesta versão.
- Histórico ecológico consultável pelo Mestre; jogadores recebem apenas os perfis de espécies visíveis.
- Encontros de criatura, chefe, evento social/ambiental e descoberta; Mestre registra e resolve resultados.
- Recompensas por descoberta ou vitória: entrega automática de itens/recursos no inventário e moedas na carteira de Fichas. Desbloqueios e personalizadas permanecem pendentes para ação do Mestre.
- Condições de recompensa validadas no servidor: atributos mínimos, descobertas, itens e dificuldade mínima do encontro. Reserva idempotente impede prêmio único duplicado para o mesmo personagem; uma falha de entrega libera a reserva para nova tentativa.
- Edição de recursos regionais, registro de coletas e tentativas de exploração.
- Migration `0021_world_economy_ecology_exploration.sql` cria economia, recursos, coleta, perfis ecológicos, histórico de ciclo, encontros, recompensas e exploração.

## v0.3.9 — Hylex World: civilizações, segredos e entidades vivas
- Geração procedural de civilizações por território, com espécies, estimativa populacional, governo, estrutura social, cultura, disposição e visibilidade.
- Geração de cidades, vilas, ruínas, postos e assentamentos ocultos; inclui o cenário de cidade superficial aparentemente abandonada que disfarça uma cidade subterrânea de anões.
- Redes rúnicas persistentes com pontos pareados, coordenadas, requisitos de ativação e regras de acesso; os nós aparecem no mapa apenas quando a rede está visível para aquele perfil.
- Criaturas, guardiões e chefes recebem personalidade, temperamento, comportamento territorial, nível de ameaça, ciclo de vida e recompensas condicionais.
- O Santuário da Fênix gera um ciclo em cinco etapas: afastamento, retorno ao ninho, postura, proteção do ovo e conclusão da incubação. Mestres podem avançar manualmente a etapa, com confirmação e auditoria.
- Segredos e descobertas recebem posição no território, CDs de observação/investigação/magia, condições, recompensas e referências que serão reveladas.
- O Mestre registra resultados de descoberta; somente sucesso ou revelação autorizada libera as entidades vinculadas para o conhecimento dos jogadores.
- API separa dados completos dos Mestres e projeções públicas/sinalizadas dos jogadores. Zoom não revela informações secretas.
- Mapas antigos podem receber conteúdo procedural sem duplicar territórios já preenchidos; verificação considera civilizações, assentamentos, redes, entidades e descobertas.
- Painel de Mestre para administrar civilizações, assentamentos, redes rúnicas, entidades e descobertas. Marcadores no mapa distinguem assentamentos, runas, entidades e segredos públicos/revelados.
- Migration `0020_world_civilizations_secrets_entities.sql` adiciona as sete tabelas de lore, rede rúnica, entidades e histórico de descobertas.
- A progressão por calendário automático ainda fica reservada ao módulo de simulação temporal; nesta versão, o Mestre pode avançar manualmente ciclos configurados.

## v0.3.8
- Adicionada biblioteca de biomas naturais, extremos, fantásticos, místicos, sobrenaturais, anômalos, de habitat e lendários.
- O gerador de mundos agora produz mosaicos de biomas determinísticos nas regiões macro e nos territórios internos, usando polígonos vetoriais próprios.
- Adicionada opção de diversidade ecológica: natural, variada ou fantástica.
- Cada bioma registra clima, escala ecológica, escala da vegetação/fauna, magia, perigo, fertilidade, flora, fauna, recursos e características.
- Adicionadas camadas de visibilidade pública, sinalizada, oculta e secreta; registros ocultos/secretos são filtrados da API para jogadores. A camada sinalizada pode revelar o perigo sem expor a natureza do bioma; o preset rúnico subterrâneo permanece secreto.
- Novo painel para Mestres consultarem, criarem, editarem e removerem biomas vinculados a territórios.
- Ação de preenchimento para mapas antigos: gera biomas apenas nas regiões sem registros e preserva os biomas existentes.
- Prévia do gerador exibe as zonas macro de biomas e contabiliza os biomas gerados.
- Migration `0019_world_map_biomes.sql` adiciona persistência estruturada para os biomas.
- Geometrias e sementes do gerador v0.3.7 são preservadas; os biomas usam fluxo aleatório derivado separado para não modificar o desenho territorial.

## v0.3.7
- Substituído o fluxo de criação de atlas vazio por um assistente de geração procedural de mundos.
- Configurações de escala (arquipélago, continente, planeta, sistema estelar e galáxia), extensão física representada (km, milhões de km, UA ou anos-luz), distribuição geográfica, densidade e semente.
- Pré-visualização vetorial determinística: a mesma semente reproduz os mesmos contornos e divisões.
- Geração persistente de mapa mundial, grandes regiões e divisões territoriais iniciais, com submapas navegáveis.
- Removida a exigência de inserir polígonos e coordenadas para cadastrar regiões manualmente; o sistema cria uma forma territorial dentro do mapa.
- Adicionada seleção de posição de marcadores clicando diretamente no mapa.
- Preservada a compatibilidade com mapas ilustrados e suas imagens de fundo.
- Adicionado zoom vetorial básico ao atlas.
- Usa a coluna `region_data_json` existente; nenhuma migration D1 necessária.
- Preparada a estrutura de metadados do gerador para expansão de biomas, civilizações, segredos e ecossistemas na Fase 3.

## v0.3.6
- Navegação lateral reorganizada por áreas funcionais e modalidade ativa.
- Separação explícita entre RPG de Fichas, RPG de Cards, fichas de habilidades, Mundo e Mapas, Comunidade e Administração.
- Mundo e Mapas disponível tanto no modo Fichas quanto no modo Cards sem alterar a modalidade ativa.
- Página inicial redesenhada como central de entrada por área, com Administração exibida somente para Mestres.
- Removidos os atalhos redundantes da base da barra lateral. Nenhuma rota, API, permissão ou tabela foi removida.
- Sem alterações no esquema D1; nenhuma migration necessária.

## v0.3.5
- Refeito o diretório de personagens do Modo Cena em uma galeria responsiva de cards visuais.
- Imagem como fundo do card, com gradiente inferior, título, nome e classificação sobrepostos.
- Status no canto superior direito e ações compactas para perfil, cópia e inventário.
- Atributos, privacidade e ferramentas administrativas permanecem disponíveis em uma seção expansível.

# Changelog — v0.3.4

## Gedo, Ficheiro, organizações e auditoria
- Fluxo de pedidos de ficha Card com limite de três solicitações por conta/dia, referência obrigatória e acompanhamento de status.
- Ficheiro administra a fila, publica fichas com preço, analisa pedidos de acesso e libera acesso temporário até o fim do dia de Brasília.
- Gedo assume pedidos, entrega Cards vinculados às fichas e só então ocorre a cobrança do comprador e o pagamento por tarefa configurado pelo Mestre.
- Cobranças e recompensas usam transações de carteira com chave idempotente; saldo insuficiente impede a entrega e a cobrança.
- Biblioteca independente de fichas do Modo Cena, com atributos estruturados, observações, tags, personagens vinculados, imagem, preço, edição, despublicação e histórico.
- Líderes e Vice-líderes podem administrar equipes da modalidade/organização vinculada; times Cena/Card são separados e aceitam líder, vice-líder e membros.
- Edição completa de cargos e permissões; mudanças, atribuições, remoções e exclusões são registradas na Auditoria.
- Recompensas de Ficheiro (Cena/Card) e Gedo configuráveis pelo Mestre, iniciando em zero para evitar valores presumidos.
- Migration `0018_gedo_scene_sheets_teams.sql`; diagnóstico D1 atualizado.

## Atualização
Execute a migration 0018 uma única vez, depois da 0017. Veja `ATUALIZAR-v0.3.4.md`.

## v0.13.0 — Etapa 6: Civilizations & Cultural Regions v1
- Expansão da geração de lore: cada civilização procedural pode receber uma área de influência cultural própria, com polígono independente das fronteiras políticas.
- Nova tabela `world_cultural_regions` para identidade cultural, idioma, religião, tradições, alcance (local/regional/transregional/diáspora), geometria e visibilidade.
- Camada cultural renderizada no mapa 2D e no globo D3, com áreas sobreponíveis e filtragem de segredos para jogadores.
- Administração: cadastro, edição e exclusão de áreas culturais; vínculo opcional com civilização e território.
- Migration `0026_world_cultural_regions.sql`; mundos anteriores preservados, sem regeneração automática.


## v0.14.0 — Etapa 7: Special Regions v1
- Nova tabela `world_special_regions` para regiões especiais com tipo, escala, intensidade, perigo, polígono, condições de entrada, regras e efeitos configuráveis e visibilidade.
- CRUD exclusivo do Mestre com validação de mapa, território, geometria e limites numéricos; auditoria de criação, edição e exclusão.
- Hylex Maps: camada de regiões especiais no mapa 2D, no globo D3 e em mapas ilustrados; controle independente para ligar/desligar.
- Jogadores recebem apenas regiões públicas ou pistas anonimizadas; áreas ocultas e secretas não são expostas.
- Migration `0027_world_special_regions.sql`; mundos existentes preservados.
- Limite: regras/efeitos são metadados para uso do Mestre, sem aplicação automática aos personagens nesta etapa.


## v0.14.0 — Etapa 7: Special Regions v1
- Nova tabela `world_special_regions` para regiões especiais com tipo, escala, intensidade, perigo, polígono, condições de entrada, regras e efeitos configuráveis e visibilidade.
- CRUD exclusivo do Mestre com validação de mapa, território, geometria e limites numéricos; auditoria de criação, edição e exclusão.
- Hylex Maps: camada de regiões especiais no mapa 2D, no globo D3 e em mapas ilustrados; controle independente para ligar/desligar.
- Jogadores recebem apenas regiões públicas ou pistas anonimizadas; áreas ocultas e secretas não são expostas.
- Migration `0027_world_special_regions.sql`; mundos existentes preservados.
- Limite: regras/efeitos são metadados para uso do Mestre, sem aplicação automática aos personagens nesta etapa.


## v0.15.0 — Etapa 8: Hylex Maps 3D Relief Globe
- Globo D3 com malha esférica de elevação e deslocamento radial dos vértices conforme o raster físico do mundo.
- Sombreamento de encostas por gradiente de altitude e paleta hipsométrica.
- LOD adaptativo conforme o zoom, com orçamento de malha limitado para preservar a interação.
- Fallback procedural determinístico quando não existe raster físico compatível.
- Camadas políticas, ecológicas, culturais, populacionais e especiais mantidas sobre o relevo.
- Nenhuma migration D1; dados e mundos existentes preservados.


## v0.16.0 — Etapa 9: Exploration Persistence & Journal
- Nova migration `0028_world_exploration_progress.sql`: resumo de progresso por personagem/descoberta, com contadores de tentativas, sucessos, parciais e falhas.
- Tentativas continuam preservadas em `world_exploration_attempts`; progresso individual associado ao dono do personagem.
- API de mapas entrega diário filtrado por usuário para jogadores e visão consolidada para Mestres.
- Painel de sistemas do mundo inclui Diário de exploração por personagem e histórico unificado de atividades.
- Diagnóstico D1 atualizado; sem reset ou regeneração de dados existentes.
