# Changelog

## v0.25.22 — Fechamento da auditoria remota da Etapa 11
- Consolida o inventário do repositório, a matriz de requisitos, as classificações e as limitações conhecidas da auditoria.
- Atualiza o roadmap com a cobertura atual: 31 migrations, 22 testes CJS e 3 testes Python/SQLite, integrados por test:all.
- Registra como pendências da Etapa 12 somente verificações que exigem Node/Python nativos, D1/Worker real, navegador e inspeção visual.
- Nenhuma lógica de produção ou migration foi alterada nesta versão documental.



## v0.25.21 — Sanitização dos marcadores públicos
- A resposta de mapas para jogadores deixa de expor linked_character_id dos marcadores, preservando os campos usados pela visualização pública.
- O Mestre continua recebendo o registro completo para administração.
- Adiciona regressão para proteger o identificador interno do personagem associado.



## v0.25.20 — Preservação do contrato visual dos mapas públicos
- Ajusta a projeção pública para preservar a seed raiz, escala, rótulo de escala e extensão já exibidos no mapa e usados na cartografia determinística.
- Continua removendo seeds internas por módulo e campos administrativos de autoria; mantém geometria e propriedades físicas públicas.
- Amplia o teste para garantir que a sanitização não remova metadados necessários ao renderizador.



## v0.25.19 — Sanitização pública de mapas e territórios
- Jogadores recebem uma projeção pública dos mapas, sem identificadores internos de autoria nem seeds raiz/de módulos; geometria de continente e propriedades físicas necessárias ao renderizador são preservadas.
- A resposta pública de territórios deixa de incluir o campo administrativo notes, mantendo atributos territoriais usados pela exploração.
- Adiciona regressões de serialização para impedir vazamento de seeds e notas privadas.



## v0.25.18 — Cobertura ampliada dos caminhos de lock por mapa
- Amplia a regressão do resolvedor para rotas de criação/geração de regiões, biomas, lore, economia, ecologia e guerras que recebem map_id no corpo.
- Verifica também as rotas de avanço de ciclo ecológico e geração de biomas, evitando que a cobertura se limite às rotas de CRUD mais comuns.

## v0.25.17 — Integração dos testes SQLite ao fluxo completo
- Adiciona um executor multiplataforma para os três testes Python/SQLite existentes, usando py -3 ou python no Windows e python3 ou python em outros ambientes.
- Adiciona npm run test:sqlite e npm run test:all, sem alterar o escopo atual de test:static.
- Torna explícita a cobertura de migrações, exclusão em cascata, progresso de exploração e restrições de regiões especiais no fluxo completo de testes.

## v0.25.16 — Aquisição obrigatória de locks em mutações protegidas
- A verificação central agora adquire automaticamente uma reserva quando o registro está livre e renova quando já pertence ao Mestre atual.
- Uma mutação só prossegue após confirmar que o lock ativo pertence ao Mestre solicitante; reservas de outros Mestres continuam retornando 423.
- A aquisição automática é registrada na auditoria; reserva manual com heartbeat permanece disponível para sessões longas.
- Adicionado teste de regressão para aquisição obrigatória e titularidade.


## v0.25.15 — Ajustes finais da renovação de locks
- Corrige a asserção de teste para refletir a cláusula `VALUES` usada na duração do lease.
- Interface esclarece a renovação automática a cada quatro minutos e a expiração após fechamento/perda da sessão.


## v0.25.14 — Renovação automática das reservas administrativas
- Reservas ativas no cliente são renovadas a cada quatro minutos e ao retornar à aba visível.
- A renovação reutiliza a rota de aquisição, preserva o ID da reserva para o mesmo titular e não permite tomar reservas ativas de outro Mestre.
- Perda de reserva por conflito/expiração remove o acompanhamento local e avisa o Mestre que está editando.
- Adicionado teste de regressão para duração, titularidade e renovação da reserva.


## v0.25.13 — Correção do alcance do teste de snapshots
- Ajusta o teste de reversão para inspecionar todo o bloco de atualização do mapa até a criação do snapshot, sem truncar a verificação antes de `region_data_json`.


## v0.25.12 — Precisão do teste de privacidade de locks
- Ajusta a regressão para inspecionar somente a consulta retornada ao cliente; o `lock_token` permanece armazenado internamente e usado na inserção, mas não é selecionado nas respostas.


## v0.25.11 — Proteção do token das reservas administrativas
- As respostas de listagem e aquisição de locks deixam de expor `lock_token`; retornam somente campos necessários à interface.
- Texto da interface atualizado para refletir que snapshots de mapas restauram também `region_data_json`.
- Teste estático verifica a ausência de `lock_token` nas respostas de lock.


## v0.25.10 — Proteção de locks em upserts de cargos
- Rotas de cadastro de cargos e de cargos salariais agora verificam a reserva quando o ID/nome resolve para um cargo existente.
- Fecha o caminho de `INSERT ... ON CONFLICT DO UPDATE` que poderia editar um cargo sem passar pelo lock usado nas rotas PATCH/PUT.
- Adicionadas asserções ao teste de cobertura administrativa.


## v0.25.9 — Locks de conta e cargo em todas as operações administrativas
- Edição do personagem de Cena e redefinição de senha agora respeitam a reserva da conta.
- Concessão, suspensão e remoção de acesso de Mestre verificam o lock da conta afetada.
- Atribuições e remoções de cargos, inclusive pela folha HAREX, verificam os locks da conta e do cargo.
- Adicionado teste estático de cobertura das rotas administrativas de conta/cargo.


## v0.25.8 — Cobertura das rotas de criação com lock de mapa
- Amplia os testes de resolução do mapa para rotas administrativas de criação e simulação que recebem `map_id` no corpo.
- Inclui populações, regiões culturais/especiais, civilizações, assentamentos, redes rúnicas, entidades, descobertas, economia, BioMend, política, controle territorial, simulação, recursos, recompensas, encontros e marcadores.


## v0.25.7 — Reversão exige reserva ativa
- A reversão de snapshots agora exige uma reserva ativa do mesmo alvo pertencente ao Mestre autenticado.
- A validação continua bloqueando reservas pertencentes a outro Mestre e impede chamadas diretas de reversão sem adquirir o lock.
- Adicionada regressão estática para a exigência de lock próprio e não expirado.


## v0.25.6 — Validação do mapa proprietário nos locks
- Prioriza o `map_id` persistido do registro ao validar mutações por ID, sem confiar em um `map_id` enviado pelo cliente.
- Mantém o `map_id` do payload apenas para operações de criação/geração que ainda não possuem registro proprietário.
- Amplia o teste de regressão para tentar adulterar o mapa enviado em operações de atualização/exclusão.


## v0.25.5 — Reversão integral de mapas
- Corrige a comparação dos snapshots de reversão para incluir `region_data_json`.
- Restaura o contorno e os metadados geográficos ao reverter uma edição de mapa.
- Adiciona teste estático para proteger o contrato de snapshot e restauração.


## v0.25.4 — Locks administrativos abrangentes do Hylex Maps
- Aplica automaticamente o lock `world_map` às mutações administrativas de camadas subordinadas, resolvendo o mapa pelo payload ou pelo registro alterado.
- Abrange biomas, populações, culturas, regiões especiais, civilizações, assentamentos, redes rúnicas, entidades, descobertas, territórios, economia/ecologia, BioMend, política, guerras, recursos, recompensas, encontros e marcadores.
- Preserva ações de jogador de coleta e exploração, que não são edição administrativa.
- Adiciona teste estático de regressão para resolução do mapa e cobertura dos principais tipos de registro.


## v0.25.3 — Privacidade espacial das pistas
- Remove coordenadas exatas de entidades, povos, assentamentos e descobertas com visibilidade `hinted`.
- Oculta polígonos de regiões especiais e culturais `hinted` nos payloads dos jogadores.
- Não envia nós rúnicos com localização exata quando a rede é apenas `hinted`.
- Amplia o contrato de regressão de visibilidade para cobrir essas camadas.


## v0.25.2 — Auditoria da Etapa 11 (em andamento)
- Corrige trabalhos BioMend vazios e a inicialização concorrente.
- Sanitiza payloads `hinted` de entidades, perfis ecológicos, recursos, recompensas e descobertas.
- Impede sobreposição/contensão de territórios no mesmo mapa, preservando fronteiras compartilhadas; cria/edita/exclui respeitando locks e auditoria.
- Impede que a edição de um contorno continental expulse territórios existentes ou sobreponha continentes irmãos.
- Corrige o escopo de seeds para distinguir territórios com o mesmo nome em continentes diferentes e aplica revisões aos módulos de lore no servidor.
- Separa seeds efetivos de assentamentos, povos, civilizações, ecologia, culturas e descobertas; alinha dependências da interface com servidor/Worker.
- Inclui povos transregionais independentes de país/civilização e culturas transregionais que podem atravessar fronteiras.
- Gera regiões especiais com seed própria, camadas de prévia e persistência; a aprovação verifica fingerprint do lore.
- A prévia agora apresenta povos, civilizações, culturas, assentamentos, entidades, descobertas e regiões especiais antes da aprovação.
- Agrega camadas populacionais, culturais e especiais no mapa-múndi e exibe descobertas `hinted` como pistas.
- Aprovação de mundos prepara o plano antes do claim e remove mundo parcial/reabre prévia se um lote D1 falhar.
- Adiciona testes de regressão; `npm run test:static` contém 17 arquivos CJS, mas não foi executado com Node nativo nesta sessão.
- Nenhuma migration aplicada, nenhum merge, deploy ou workflow executado.

## v0.25.1 — Correções de validação e preparação das Etapas 10–12
- Documenta a convenção canônica de coordenadas normalizadas para pontos e polígonos geográficos.
- Corrige o padrão de teste dos três presets de densidade do globo.
- Inclui os contratos de geração e geometria física no comando `npm run test:static`.
- Registra as Etapas 11 (auditoria integral de requisitos versus código) e 12 (aplicação local e validação prática final).
- Nenhuma migration foi aplicada e nenhuma implantação foi realizada.

## v0.25.0 — Etapa 9: Raças, Povos e Civilizações
- Distribuição populacional e áreas culturais recebem módulos de seed independentes de civilizações e assentamentos.
- Geração considera múltiplos biomas e métricas climáticas/topográficas, com compatibilidade ambiental heurística.
- Idiomas, crenças e tradições culturais têm seed própria e combinações variadas, sempre revisáveis pelo Mestre.
- Amplia perfis de presença: povos originários, maiorias, minorias, diásporas, grupos nômades, sazonais e núcleos isolados.
- Regiões populacionais são nomeadas e independem de cidades, assentamentos e fronteiras políticas.
- Rótulos cartográficos exibem nomes próprios no mapa 2D e no globo.
- Cadastro e edição permitem associar povos a civilizações, com validação de mapa; cartões civilizatórios mostram os povos vinculados sem expor relações ocultas.

## v0.24.0 — Etapa 8: clima, biomas, ecossistemas e BioMend

- Biomas recebem métricas climáticas/topográficas determinísticas e classificação inspirada em Köppen; seleção guiada pelos rasters do mundo.
- Servidor e Worker validam os novos campos; cartões de bioma exibem métricas ambientais aos Mestres.
- Simulação ecológica integra compatibilidade climática, umidade, sazonalidade e disponibilidade de recursos.
- BioMend oferece diagnóstico retomável (12 biomas por lote), recomendações e aplicação somente após aprovação explícita do Mestre.
- Migrations 0030 e 0031; testes de contrato adicionados. Validação Node/D1/visual fica para a Etapa 10.

## v0.23.0 — Etapa 8 (parte 1): clima e biomas

- Biomas passam a receber métricas climáticas e topográficas amostradas deterministicamente por polígono.
- Classes climáticas inspiradas em Köppen orientam a seleção de presets nos mapas existentes.
- Métricas de temperatura relativa, precipitação, umidade, altitude, declive, sazonalidade e heterogeneidade são persistidas e exibidas aos Mestres.
- Servidor e Worker compartilham a mesma lógica de amostragem; migration 0030 adiciona os campos sem recriar dados.
- Etapa 8 continua: BioMend e processamento ecológico retomável ainda pendentes.

## v0.22.0 — Etapa 7: cidades e assentamentos

- Cadastro de assentamentos com coordenadas geográficas normalizadas opcionais.
- Validação no servidor para impedir pontos fora do território selecionado.
- Edição de posição, território e vínculo com civilização, preservando o ID do assentamento.
- Auditoria de alterações geográficas e teste de contrato estático.
- Sem migration nova; assets atualizados com cache-busting v0.22.0.

## v0.21.3 — Etapa 6: refinamento da interação móvel

- Modo de desenho captura os gestos de toque para registrar e ajustar vértices sem deslocar a página acidentalmente.
- Cache dos assets atualizado para v0.21.3.

## v0.21.2 — Etapa 6: limites de continentes e territórios

- Exibição dos contornos dos continentes filhos no mapa-pai e na textura-base do globo.
- Edição de um continente filho diretamente no mapa-pai, além da edição ao abrir o próprio continente.
- Validação topológica de polígonos: rejeita áreas degeneradas, vértices repetidos e cruzamentos.
- Territórios manuais e atualizados são validados contra o limite do continente pai.
- Geração automática de territórios reduz progressivamente a forma para caber em limites côncavos.
- Assets atualizados com cache-busting v0.21.2.

## v0.21.0 — Etapa 6: Editor de continentes e territórios

- Criação manual de continentes com contorno geográfico opcional.
- Editor visual de contornos diretamente no mapa 2D, com desfazer, limpar e aplicar ao formulário.
- Edição de limites de continentes já cadastrados.
- Criação e edição de territórios por vértices normalizados (x,y), sem persistir coordenadas de tela.
- Validação de 3 a 200 vértices e limites geográficos [0,1].
- Preservação dos IDs dos territórios durante alterações de geometria, mantendo vínculos com biomas, civilizações, economia e camadas temáticas.
- Auditoria das alterações geométricas e respeito às reservas administrativas do mapa.
- Nenhuma migration nesta etapa; reutiliza world_maps.region_data_json e world_map_regions.polygon_json.

# Changelog — Hylex Verse RPG Manager

## v0.20.0 — Etapa 5: Prévia, Aprovação e Regeneração
- Prévia de geração persistida com hash SHA-256, proprietário, expiração e ciclo de vida.
- Aprovação explícita e de uso único antes da criação do mundo.
- Descarte de prévias pendentes.
- Revisões determinísticas de seeds por módulo, com preservação da seed principal.
- Regeneração modular com cascata automática de dependências.
- Interface responsiva para revisar, regenerar e aprovar.
- Migration 0029 para persistir metadados de prévias.
- Testes estáticos de contrato adicionados; execução runtime e validação visual reservadas ao encerramento do roadmap.
- Sem merge, deploy ou publicação.

# Changelog — Hylex Verse RPG Manager

## v0.19.0 — Etapa 4: Sistema de Seeds por Módulo
- Criado contrato determinístico v1 para derivar seeds por módulo e escopo sem alterar a seed principal.
- Registradas dependências entre geologia, hidrologia, clima, continentes, territórios, regiões geográficas, biomas, assentamentos, civilizações, ecologia, culturas e descobertas.
- Servidor e Worker compartilham a mesma derivação; a validação do servidor recalcula o manifesto e não confia em valores enviados pelo cliente.
- Separados streams de geração para geologia, hidrologia, clima, máscara continental, biomas, nomes continentais, territórios, regiões geográficas, âncoras de assentamentos e lore inicial.
- Manifesto persistido nos metadados do mundo principal e dos mapas-filhos; mundos antigos permanecem compatíveis.
- Incluído teste estático do contrato e da paridade servidor/Worker.
- Nenhuma migration D1; sem merge, deploy ou publicação. Execução Node e validação visual ficam para o fechamento do roadmap.

# Changelog — Hylex Verse RPG Manager

## v0.18.3 — Etapa 3: integridade do motor climático (implementação concluída)
- Reforçada a identidade do modelo climático: versões desconhecidas são rejeitadas e rasters exclusivos do v2 não podem ser aceitos com identificador removido ou alterado.
- Mantida a compatibilidade com payloads físicos v8 legados que não possuem os campos exclusivos do modelo v2.
- Direção e intensidade dos ventos agora são geradas em toda a malha, incluindo oceanos.
- Acrescentados testes de regressão para downgrade de identidade, compatibilidade legada e cobertura global dos ventos.
- Documentação técnica, status da etapa e roteiro de validação atualizados.
- A suíte automatizada está preparada, mas sua execução e a validação visual/integrada ficam para o fechamento do roadmap.
- Nenhuma migration D1; sem merge, deploy ou publicação.

## v0.18.2 — Etapa 3: correções de direção e persistência climática (em validação)
- Corrigida a compactação dos quatro setores de direção dos ventos; os quatro rumos agora permanecem distintos no raster consumido pelo mapa.
- Corrigida a validação da prévia no servidor: os quatro rasters sazonais são conferidos com tamanho 4N e preservados no payload físico final.
- Rasters de direção e intensidade das correntes oceânicas agora são validados e preservados durante a sanitização do payload.
- Worker e servidor mantêm paridade exata no bloco climático.
- Corrigido o raster global de ventos: direção e intensidade agora são calculadas também sobre oceanos, em vez de deixar as células oceânicas com valores zerados.
- O contrato de identidade do clima impede downgrade por alteração/remoção do identificador quando campos exclusivos do v2 estão presentes, sem quebrar payloads físicos v8 legados que não possuem esses campos.
- Adicionados cenários numéricos controlados para inversão sazonal hemisférica, média anual simétrica e faixa válida das correntes.
- Servidor e Worker agora rejeitam payloads v2 incompletos: todos os rasters climáticos, as quatro temperaturas sazonais e os metadados do modelo são obrigatórios e conferidos antes do uso; versões físicas antigas sem `planetary-climate-v2` continuam no caminho compatível.
- Adicionado comando `npm run test:static` para executar as verificações estáticas do motor e do globo.
- Nenhuma migration D1; sem merge, deploy ou publicação.


## v0.18.1 — Etapa 3: Camadas climáticas no Hylex Maps (em andamento)
- Adicionado seletor de camadas climáticas ao explorador cartográfico.
- Disponíveis temperatura anual, primavera, verão, outono, inverno, precipitação, umidade, ventos e correntes oceânicas.
- Rasters climáticos são decodificados de forma opcional, mantendo compatibilidade com mapas antigos sem os novos campos.
- Camadas renderizadas no mapa 2D, no globo D3 de fallback e na textura transparente do globo WebGL.
- Adicionado cache de raster, legenda contextual e estilos responsivos para o controle de clima.
- Testes estáticos de contrato ampliados; suíte Node não executada nesta sessão.
- Nenhuma migration D1.

## v0.18.0 — Etapa 3: Motor Climático v2 (em andamento)
- Evoluído o modelo climático planetário para v2, preservando o envelope físico v8 e a compatibilidade com mundos já gerados.
- Temperaturas anuais acompanhadas por quatro rasters sazonais, com verão/inverno invertidos entre os hemisférios e inclinação axial de 23,4°.
- Adicionadas direção e intensidade de correntes oceânicas aproximadas pelo padrão de ventos e efeito de Coriolis.
- A influência térmica das correntes alcança áreas costeiras e participa do cálculo de umidade; transporte de vapor, precipitação orográfica e sombra de chuva foram preservados.
- Worker e servidor usam o mesmo gerador determinístico; validação do servidor confere resolução e integridade dos novos rasters.
- Versão do algoritmo planetário elevada para HYLEX-WORLD-ENGINE-11.
- Sem migrations D1. Visualização cartográfica das novas camadas e validação integrada permanecem como trabalho desta etapa.

## Nota de correção histórica — v0.16.2

A descrição antiga da v0.15.0 como “globo 3D”, “malha esférica de elevação” e deslocamento radial de vértices não correspondia ao código efetivamente entregue. A implementação era Canvas 2D com D3 `geoOrthographic` e deslocamento visual em coordenadas de tela. O rótulo atual foi corrigido para “Globo ortográfico”; a barra de progresso do Worker agora avança sem regressões e não declara 100% antes da validação/salvamento no servidor; a engine 3D real (geometria de terreno, WebGL e câmera em perspectiva) permanece como objetivo da Etapa 2.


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
- Sem alterações de banco ou migrations. D3 é solicitado ao CDN somente ao abrir o globo ortográfico.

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


## v0.15.0 — Etapa 8: Globo ortográfico com relevo projetado (Canvas 2D)
- Projeção D3 `geoOrthographic` desenhada em Canvas 2D.
- Relevo visual sombreado, amostrado do raster físico ou por fallback procedural determinístico.
- Densidade de amostragem ajustada conforme a escala, sem geometria de terreno 3D.
- Camadas políticas, ecológicas, culturais, populacionais e especiais projetadas sobre a esfera.
- Nenhuma migration D1; dados e mundos existentes preservados.


## v0.16.0 — Etapa 9: Exploration Persistence & Journal
- Nova migration `0028_world_exploration_progress.sql`: resumo de progresso por personagem/descoberta, com contadores de tentativas, sucessos, parciais e falhas.
- Tentativas continuam preservadas em `world_exploration_attempts`; progresso individual associado ao dono do personagem.
- API de mapas entrega diário filtrado por usuário para jogadores e visão consolidada para Mestres.
- Painel de sistemas do mundo inclui Diário de exploração por personagem e histórico unificado de atividades.
- Diagnóstico D1 atualizado; sem reset ou regeneração de dados existentes.

## v0.16.1 — Checkpoint de auditoria da Etapa 1

- Registra auditoria inicial do Hylex Maps: renderização Canvas 2D/D3, zoom, relevo, camadas, geração e gerenciamento.
- Registra pendências de validação e próximos passos da Etapa 1.
- Nenhuma alteração funcional ou migration nova.


## v0.16.2 — Auditoria e fundação do Hylex Maps

- Corrige exclusão de mapas e descendentes, incluindo bloqueio por reservas de edição e auditoria atômica.
- Expõe exclusão segura na interface do Mestre.
- Distingue preparação local da geração de validação e salvamento no servidor.
- Documenta o contrato de dados para o futuro renderizador 3D.
- Atualiza cache-busting dos recursos estáticos.
- Nenhuma migration nova.


## v0.16.3 — Fechamento da auditoria e correções de integridade

- A exclusão recursiva repete a proteção contra reservas ativas dentro do `DB.batch`, fechando a janela entre a consulta e a exclusão.
- O log de auditoria só é inserido quando a exclusão efetivamente remove mapas.
- O teste de regressão valida a guarda transacional, cascatas, locks próprios/expirados e integridade das chaves estrangeiras.
- O progresso do Worker é monotônico e não chega a 100% antes da validação e persistência no servidor.
- A interface identifica o renderizador legado como “Globo ortográfico”; a engine 3D real continua sendo a Etapa 2.
- Nenhuma migration nova.


## v0.17.0 — Etapa 2, primeira implementação da Hylex 3D Engine

- Adicionada cena Three.js/WebGL com esfera real, textura cartográfica, iluminação, atmosfera e deslocamento geométrico por elevação.
- Rotação, inclinação e zoom por distância de câmera.
- Preservada a visualização 2D; etapa ainda em andamento e sem publicação.


## v0.17.2 — estabilidade, relevo e desempenho da Etapa 2

- O relevo da esfera recebeu deslocamento um pouco mais legível e uma paleta de altitude (terras baixas, elevações e picos), sem colorir artificialmente o oceano.
- O sombreado de vertentes agora compara a normal da malha com a direção radial local, em vez de usar a latitude como aproximação de inclinação.
- A verificação de continência usa caixas delimitadoras dos polígonos antes do teste ponto-no-polígono, reduzindo trabalho durante a construção dos vértices.
- Reduzido o limite de pixel ratio em telas compactas para controlar o custo de renderização em celulares.
- A inicialização 3D agora descarta o renderer/contexto se falhar e mantém o mapa 2D utilizável; também evita concluir uma inicialização depois que o explorador foi fechado.
- O arrasto manual interrompe a inércia anterior antes de iniciar uma nova órbita.
- Nenhuma alteração de banco de dados ou migration.


## v0.17.1 — refinamentos da Etapa 2

- Adicionado amortecimento de órbita após arrastar o globo, com desaceleração progressiva e limites de inclinação preservados.
- Adicionada tintura sutil por vértice baseada na elevação, mantendo a textura de biomas como camada principal.
- Corrigido o descarte de recursos WebGL: materiais, geometria da atmosfera, estrelas, textura e malha do planeta são liberados ao desmontar o explorador.
- Nenhuma alteração de banco de dados ou migration.


## v0.17.3 — correção de altitude por vértice e fullscreen

- Corrigido erro de escopo no cálculo das cores do relevo: cada vértice agora consulta seu próprio valor no array de altitudes, evitando referência a uma variável local de outro loop.
- Vértices oceânicos ou com altitude inválida mantêm a cor neutra da textura.
- Tela cheia agora usa fallback consistente quando a Fullscreen API é recusada ou não existe, sem alternar o estado de forma imprevisível.
- Adicionado fallback CSS `100vh` antes de `100dvh` para navegadores móveis.
- Nenhuma alteração de banco de dados ou migration.


## v0.17.4 — fechamento técnico da Etapa 2
- Corrigida a condição de corrida entre a inicialização assíncrona do Three.js e a escolha posterior do modo 2D.
- A inicialização da engine não oculta o Canvas 2D antes da confirmação da transição para o globo.
- Ampliados os testes de regressão para filtros de visibilidade, camadas 3D e cancelamento de transição.
- A implementação técnica da Etapa 2 está concluída; a validação visual foi agrupada para a revisão global após todas as etapas.
- Nenhuma migration D1.
