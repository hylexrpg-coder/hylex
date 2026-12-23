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
