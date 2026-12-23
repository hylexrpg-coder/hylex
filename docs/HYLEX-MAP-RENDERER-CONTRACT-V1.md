# Hylex Maps — Contrato de dados do renderizador v1

**Status:** contrato de compatibilidade para a futura engine 3D. Não altera o banco nem inicia a implementação Three.js.

## Objetivo

Permitir substituir o atual renderizador Canvas 2D/D3 por uma engine tridimensional sem reescrever os dados geográficos persistidos. O renderizador é consumidor dos dados; não é a fonte de verdade do mundo.

## Fontes canônicas atuais

- `world_maps`: nós hierárquicos do atlas. `parent_id` liga mundo, continente e subdivisões.
- `world_map_regions`: regiões e territórios associados a um mapa, com polígonos em `polygon_json`.
- `world_map_biomes`, `world_special_regions`, `world_cultural_regions` e `world_population_regions`: camadas temáticas vinculadas ao mapa e, quando aplicável, a uma região.
- `world_map_markers`, `world_settlements`, `world_entities`, `world_discoveries`, `world_rune_nodes` e frentes de guerra: entidades localizáveis.
- `world_maps.region_data_json.generator`: metadados e seed do gerador.
- `world_maps.region_data_json.physical`: raster físico planetário serializado.

## Convenção espacial legada

Os polígonos e pontos atuais utilizam coordenadas normalizadas:

- `x` em `[0,1]`, convertido para longitude por `longitude = x * 360 - 180` graus.
- `y` em `[0,1]`, convertido para latitude por `latitude = 90 - y * 180` graus.
- As coordenadas descrevem posições geográficas e não pixels da tela. Zoom, rotação, escala de tela e projeção nunca devem ser persistidos como coordenadas do mundo.
- Polígonos devem manter seus IDs e relações. A projeção para uma tela ou esfera é responsabilidade do adaptador de renderização.

## Raster físico

O gerador atual persiste um raster de versão 8 com dimensões conforme a densidade (`128×64`, `192×96` ou `256×128`). Os campos incluem elevação, mapa e limites de placas, uplift, umidade, temperatura e precipitação, além de campos opcionais de declive, forma de relevo, erosão, clima de vento e classificação de bioma.

Os rótulos e versões são dados. Não presumir que um mapa antigo terá todos os campos opcionais. Um leitor deve validar versão, dimensões e comprimento dos dados antes de utilizá-los, e deve degradar graciosamente quando algum campo estiver ausente.

## Requisitos para uma engine 3D futura

1. Não alterar a convenção espacial nem sobrescrever os polígonos existentes durante a migração do renderizador.
2. Converter longitude/latitude em vetores na esfera e amostrar o raster físico de maneira coerente com a grade e sua longitude cíclica.
3. Construir relevo a partir de elevação real, em geometria/height displacement; símbolos, bump maps isolados ou desenhos não contam como relevo geométrico.
4. Utilizar projeção de câmera e orientação independentes dos dados persistidos.
5. Renderizar cada camada temática com identidade, categoria, legenda, visibilidade, estilo e hit-testing próprios.
6. Não inferir que uma cor, emoji ou marcador sem metadados possui significado semântico.
7. Oferecer LOD por distância/visibilidade sem duplicar nem alterar entidades canônicas.
8. Manter compatibilidade com mapas sem raster físico ou com versões antigas do raster.
9. Separar carregamento de dados, geração procedural, validação e renderização.
10. Preservar IDs estáveis para seleção, edição, histórico e ligações com entidades do RPG.

## Limites conhecidos da versão atual

O globo atual utiliza D3 `geoOrthographic` e Canvas 2D. O relevo desenhado por `drawGlobeRelief` desloca visualmente amostras projetadas no canvas; não constrói uma malha esférica 3D com câmera de perspectiva e geometria de terreno. A próxima etapa de engine deve substituir essa camada de apresentação, preservando este contrato de dados.

## Proibições de compatibilidade

- Não converter latitude/longitude em coordenada de tela no banco.
- Não armazenar seed de módulo futura dentro do mesmo campo `seed` da geração antiga sem versionamento.
- Não destruir a relação `parent_id` para simular camadas de mapa.
- Não fundir territórios políticos, regiões geográficas, biomas e áreas culturais em uma única tabela/camada.
