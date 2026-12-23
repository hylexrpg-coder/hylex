# Hylex Maps — Contrato atual dos renderizadores

**Status:** implementação 2D e engine Three.js/WebGL presentes na branch de desenvolvimento. Este documento substitui a descrição antiga que tratava Three.js como engine futura.

## Fontes canônicas

- `world_maps`: atlas hierárquico e metadados de geração.
- `world_map_regions`: polígonos de continentes e territórios administrativos.
- `world_map_biomes`, `world_special_regions`, `world_cultural_regions` e `world_population_regions`: camadas temáticas independentes.
- `world_map_markers`, `world_settlements`, `world_entities`, `world_discoveries`, `world_rune_nodes` e frentes de guerra: entidades localizáveis.
- `world_maps.region_data_json.physical`: raster físico planetário.

## Coordenadas canônicas

- `x` em `[0,1]`, longitude = `x * 360 - 180` graus.
- `y` em `[0,1]`, latitude = `90 - y * 180` graus.
- Coordenadas persistidas não são pixels, zoom, coordenadas de tela ou posições dependentes da câmera.
- Polígonos e IDs permanecem canônicos; projeção e câmera pertencem ao renderizador.

## Renderizador 2D

- Canvas com pan, zoom, wheel, pinch e tela cheia.
- Textura de terreno reconstruída para a área visível; há oito estágios de frequência/detalhe e processamento por lotes de linhas via `requestAnimationFrame`.
- A aproximação revela, em sete níveis, países/fronteiras, estados/províncias, distritos, cidades/vilas/reinos, ruas/estradas e construções.
- Subdivisões e elementos locais são determinísticos por seed e identificador do pai.
- Parte dos detalhes finos é procedural e transitória no navegador; não é gravada automaticamente como nova geografia canônica em D1.

## Engine Three.js/WebGL

- `ensureGlobe3D` cria cena Three.js com `WebGLRenderer`, câmera em perspectiva, luzes, atmosfera e estrelas.
- A esfera usa `SphereGeometry(1, 256, 160)`.
- O raster físico de elevação desloca radialmente os vértices em terra; a água permanece praticamente esférica.
- A textura cartográfica base é um CanvasTexture 2048×1024; um segundo CanvasTexture transparente recebe camadas temáticas/climáticas.
- O globo recebe hidrografia, regiões, biomas, povos, culturas e regiões especiais.
- Rotação, inclinação visual, zoom por câmera, inércia e resize são controlados separadamente dos dados persistidos.
- A inicialização depende da importação Three.js pela CDN. Se WebGL/CDN falhar, a interface retorna ao mapa 2D e informa o erro.
- A desmontagem descarta renderer, geometria, materiais e texturas.

## Limitações atuais que a auditoria mantém explícitas

- O globo usa malha fixa 256×160; não há tesselação adaptativa/LOD geométrico por distância.
- A textura 3D base/overlay permanece em 2048×1024; não há troca de resolução ou streaming de tiles no globo por zoom.
- O LOD de oito estágios e a geração de estados/distritos/localidades/ruas/construções descritos acima pertencem ao mapa 2D, não são equivalentes a LOD do globo.
- Detalhes urbanos locais gerados no navegador são transitórios; para persistência canônica é necessário cadastro/edição por Mestre ou uma futura etapa de geração persistente.
- A existência de código Three.js não substitui inspeção visual de UV, costura, polos, relevo, desempenho móvel, fullscreen e fallback. Essa validação permanece na Etapa 12.

## Compatibilidade

Os leitores devem validar versão, dimensões e comprimento dos rasters. Campos físicos opcionais podem estar ausentes em mundos antigos. Ausência de raster compatível deve resultar em fallback cartográfico sem alterar os dados canônicos.
