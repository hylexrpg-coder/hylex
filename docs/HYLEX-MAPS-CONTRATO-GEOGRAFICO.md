# Hylex Maps — contrato geográfico v1

## Estado e escopo

Este documento formaliza a base espacial usada pelo gerador, pela interface 2D e pelo globo. Ele não altera o formato existente das coordenadas persistidas nem introduz um motor de mapas ou uma migration. O módulo executável é `public/world-geography-contract.js`; `public/app.js`, `public/world-generator.worker.js` e `src/index.js` carregam o mesmo módulo.

O contrato organiza dados existentes. Ele não afirma que a física atual seja uma simulação completa: placas são aproximadas por campos procedurais, erosão é uma transferência local limitada, correntes são campos zonais aproximados e o raster físico continua finito. Essas limitações pertencem às etapas futuras de geologia, hidrologia, clima e LOD.

## Coordenadas canônicas

- Ordem nas APIs geográficas: `longitude, latitude`, em graus. Longitude positiva aponta para leste; latitude positiva para norte.
- Longitude canônica: `[-180, 180)`. `+180°` e `-180°` representam o mesmo meridiano e normalizam para `-180°`.
- Latitude: `[-90, 90]`; valores fora do intervalo são inválidos.
- Coordenada normalizada Plate Carrée: `x = (longitude + 180) / 360`, `y = (90 - latitude) / 180`. O topo (`y=0`) é norte e a base (`y=1`) é sul. `x` é periódico; `y` não é.
- Armazenamento existente: polígonos usam pontos normalizados `{x,y}` em `polygon_json`. Valores geográficos de entrada podem ser normalizados na fronteira da aplicação; depois disso, operações geométricas usam somente coordenadas normalizadas.
- Precisão numérica de transformação: IEEE-754 `Number` (64 bits). Rasters físicos mantêm a resolução e quantização próprias, atualmente 8 bits por amostra em base64; o contrato não promete precisão subpixel para esses dados.

## Esfera e UV

A esfera tem raio unitário antes da aplicação de altitude. Eixos: `+Y` é o polo norte; longitude `0°` aponta para `-X`; `+90°` aponta para `+Z`; `±180°` aponta para `+X`.

Three.js `SphereGeometry` inicia `u=0` na direção `-X`, que corresponde a longitude `0°` neste contrato, e aumenta `u` para leste. A correspondência é `x_normalizado = wrap01(u + 0.5)` e `y_normalizado = 1-v`. A textura e o overlay recebem o mesmo deslocamento horizontal de meia volta, já usado pelos materiais do globo.

No polo, longitude não tem significado geométrico. A projeção mantém a longitude recebida para permitir ida e volta de coordenadas; a inversa da posição esférica escolhe `0°` de forma determinística no eixo polar.

O mapa global permanece equiretangular / Plate Carrée: simples, periódico e diretamente compatível com raster e UV esférica. Ele não preserva área; isso não deve ser usado para estimar área física sem correção de latitude. Projeções regionais podem ser acrescentadas posteriormente como visualizações derivadas, sem alterar a fonte geográfica.

## Antimeridiano, polos e polígonos

- Anéis normalizados são listas sem vértice de fechamento repetido; fechamento é implícito.
- Arestas que chegam à vizinhança de `x=0`/`x=1` usam o caminho curto e cruzam a emenda; anéis largos fora dessa vizinhança preservam a sequência normalizada original. Essa regra mantém polígonos continentais amplos sem confundi-los com pequenas regiões sobre o antimeridiano.
- Antes de desenhar no plano ou produzir GeoJSON para D3, `splitNormalizedRing` desdobra longitude e corta o anel em faixas de mundo. Cada parte fica em `[0,1]`, evitando uma linha que atravesse o mapa inteiro.
- Ponto-em-polígono e área do anel operam na cópia desdobrada; coordenadas da tela não são usadas como dados espaciais.
- Os geradores raster reservam uma coluna oceânica como emenda cartográfica. Regiões manuais que cruzam a emenda continuam válidas e são divididas somente na apresentação. A validação topológica detecta área nula, autointerseção e anéis que dão uma volta completa pelo polo/globo, que exigem geometria multipart explícita.
- Polígonos que circundam um polo ou cobrem mais de metade do planeta são ambíguos como um único anel normalizado. Devem ser representados explicitamente como partes/multipolígono na camada de dados; a heurística de caminho curto destina-se a regiões locais e continentais.
- Buracos internos e anéis múltiplos não estão representados pelo formato legado de `{x,y}[]`; esta etapa não os inventa. GeoJSON recebido com múltiplas partes preserva a primeira parte compatível com o contrato legado. Suporte completo a buracos/multipolígonos é uma evolução de schema/API separada.

## Grade e identificadores

Rasters são row-major: `index = row * width + column`; o ponto representativo da célula é seu centro `((column+0.5)/width, (row+0.5)/height)`. Colunas são periódicas no globo; linhas não atravessam os polos.

`gridCellId(width,height,column,row)` produz IDs determinísticos incluindo dimensões e índice. `featureId(seed,layer,key)` produz uma identidade espacial reproduzível para feições geradas. Rios, lagos, montanhas, florestas, massas terrestres e territórios recebem `spatial_id` na geração. O metadata JSON já existente grava a versão do contrato e os IDs das massas/territórios. As chaves primárias D1 permanecem IDs de registros, estáveis durante a vida do registro; não foram substituídas por IDs derivados de seed.

## Compatibilidade e fonte compartilhada

- A versão do contrato acompanha `physical.coordinateContract` e `world_maps.region_data_json.generator.coordinate_contract_version`.
- O Worker do navegador, o Worker Cloudflare e a UI usam o mesmo módulo de conversões. O núcleo completo de geração continua em duplicata entre navegador e servidor; os testes de geração Worker/servidor continuam sendo a proteção de paridade existente.
- Raster e polígonos continuam em `region_data_json`, `polygon_json` e nas tabelas atuais. Nenhuma migration é necessária para esta etapa.
- A grade física atual continua em `128×64`, `192×96` ou `256×128`, conforme densidade. O identificador da célula inclui a grade para evitar colisões entre resoluções.

## Base científica e limites

Projeções representam uma superfície curva em plano e cada projeção tem distorções próprias; a escolha aqui otimiza compatibilidade entre mapa mundial e UV, não mensuração de área ([QGIS, CRS e projeções](https://docs.qgis.org/3.44/en/docs/gentle_gis_introduction/coordinate_reference_systems.html)).

O relevo futuro deve ligar placas, limites, subducção, rifts, erosão e sedimentação; processos tectônicos distintos formam estruturas distintas, portanto ruído não pode ser apresentado como tectônica ([USGS, tectonic processes](https://www.usgs.gov/centers/whcmsc/science/tectonic-processes); [USGS, geomorphology and sediment transport](https://www.usgs.gov/centers/washington-water-science-center/science/geomorphology-sediment-transport)).

O fluxo superficial segue gradientes e gravidade. Correntes oceânicas têm causas combinadas, incluindo vento, maré e densidade; o campo atual do Hylex é uma aproximação, não uma circulação completa ([NOAA, currents](https://oceanservice.noaa.gov/education/tutorial_currents/welcome.html)).

Biomas devem ser derivados de mais de uma condição ambiental e as classes climáticas usam temperatura, precipitação e sazonalidade, não uma cor procedural arbitrária ([FAO, terrestrial ecoregions](https://www.fao.org/land-water/land/land-governance-and-planning/land-resources-planning-toolbox/detail/terrestrial-ecoregions-of-the-world-%28teow%29/en); [Köppen-Geiger, Scientific Data 2023](https://www.nature.com/articles/s41597-023-02549-6)).

Para refinamento futuro do globo, a decisão de LOD deve usar erro visual da tela, distância e dimensão dos patches, em vez de simplesmente ampliar uma textura ([Cesium, screen-space error](https://cesium.com/learn/cesium-native/ref-doc/selection-algorithm-details.html)). A malha de esfera atual permanece fixa nesta etapa.
