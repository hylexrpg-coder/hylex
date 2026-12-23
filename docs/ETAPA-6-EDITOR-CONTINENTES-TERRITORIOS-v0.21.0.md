# Etapa 6 — Editor de Continentes e Territórios

## Modelo
- Continentes continuam sendo nós `world_maps` filhos de um mundo.
- O limite de um continente manual é salvo em `region_data_json.generator.boundary`.
- Territórios continuam sendo registros de `world_map_regions`, com geometria em `polygon_json`.
- A geometria usa coordenadas normalizadas x/y entre 0 e 1. A interface e o banco não armazenam pixels, zoom ou coordenadas de tela.

## Interface
- O formulário de submapa oferece campo opcional para o contorno do continente.
- O formulário de novo território aceita um polígono manual; quando vazio, conserva a geração inicial procedural.
- O formulário de edição carrega os vértices atuais e permite alterar o contorno junto dos atributos territoriais.
- Sintaxe: `0.12,0.2 0.3,0.18 0.34,0.5 0.2,0.7`.

## Validação e segurança
- Entre 3 e 200 vértices.
- Cada par deve ter exatamente duas coordenadas numéricas finitas, dentro do intervalo [0,1].
- Atualizações territoriais são escopadas pelo ID e pelo mapa proprietário.
- Edições respeitam a reserva administrativa do mapa.
- O ID territorial é preservado para não romper relações com biomas, civilizações, economia, recursos e outras camadas.
- Alterações são registradas na auditoria existente.

## Limites desta entrega
- A edição de geometria é por lista de vértices; um modo de desenho direto com o ponteiro sobre o mapa e ferramentas avançadas de topologia/recorte continuam pendentes para refinamento posterior.
- Testes runtime e inspeção visual do renderizador ficam para o encerramento integrado do roadmap.
- Não requer migration.

## Desenho direto no mapa
- O botão "Editar contornos" abre o painel do editor no próprio Hylex Maps.
- No modo 2D, o Mestre escolhe novo território, novo continente, um território existente ou o contorno do continente aberto.
- Cada clique adiciona um vértice na posição geográfica real, convertida pela transformação atual de zoom e deslocamento do mapa.
- O editor permite desfazer o último ponto, limpar o desenho, continuar desenhando e aplicar o polígono ao formulário correspondente.
- O formulário permanece responsável pela confirmação final e persistência; o desenho não salva silenciosamente.
- O modo de desenho fica separado da navegação por arraste para evitar movimentação acidental do mapa.
- A edição do contorno de continente é persistida pelo PATCH do mapa em `region_data_json.generator.boundary`.

- O formulário de edição de um continente carrega seu limite atual, permitindo revisão manual ou substituição pelo desenho direto no mapa.

- Em contornos já carregados, o Mestre pode arrastar vértices existentes para reposicioná-los e remover o vértice selecionado; isso permite corrigir a forma sem redesenhar o polígono inteiro.

- O mapa-pai também exibe os contornos dos submapas do tipo continente; o Mestre pode selecionar um desses continentes no editor e alterar seu limite diretamente sobre o mapa-pai, salvando a alteração no registro do submapa.

## Integridade topológica
- Polígonos com área degenerada, vértices consecutivos repetidos ou cruzamento entre arestas são rejeitados no servidor.
- Territórios manuais e editados precisam permanecer dentro do contorno do continente pai, com amostragem ao longo das arestas.
- Territórios automáticos usam redução progressiva da geometria até caber no continente, evitando recortes por semiplanos inadequados a limites côncavos.
