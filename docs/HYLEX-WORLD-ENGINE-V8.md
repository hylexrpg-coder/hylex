# HYLEX WORLD ENGINE v8

## Objetivo

A v8 substitui a geração radial de continentes por um modelo procedural determinístico, geologicamente inspirado. A saída é um único conjunto de dados físicos usado pela prévia, pelo mapa 2D, pelo globo D3 e pelo salvamento no Hylex World.

## Pipeline

1. **Malha esférica e placas** — a rasterização latitude/longitude é avaliada em vetores unitários. Centros de placas são distribuídos na esfera; cada placa recebe velocidade tangencial e classe de crosta. Os modos de geografia alteram o agrupamento de placas continentais.
2. **Crosta** — campos de elevação multiescala combinam a classe de crosta, distância relativa a fronteiras, convergência/divergência e ruído em direções tridimensionais.
3. **Costas e massas terrestres** — um limiar global de nível do mar classifica células terrestres e oceânicas. Pequenos arcos insulares são adicionados em zonas oceânicas de convergência. Componentes conectados são separados em continentes e ilhas; a emenda do atlas é escolhida numa coluna de baixa cobertura terrestre e reservada como oceano. As linhas polares também são mantidas como oceano no raster 2D para evitar polígonos globais degenerados.
4. **Relevo e depressões** — uma suavização inicial e três passagens de transferência de material entre células vizinhas aproximam a erosão térmica. Priority-Flood resolve depressões e constrói destinos de fluxo para jusante.
5. **Clima** — temperatura depende principalmente de latitude e altitude. Umidade depende de distância da costa, ruído climático, latitude e transporte zonal simplificado de vapor. A subida do ar sobre encostas aumenta a condensação e produz sombra de chuva aproximada.
6. **Hidrologia** — a contribuição hídrica é acumulada seguindo a árvore de fluxo. Um limiar de contribuição cria trechos fluviais; depressões fechadas podem gerar lagos e bacias endorreicas.
7. **Feições e biomas** — elevação, umidade e temperatura alimentam os marcadores de montanha, floresta e a seleção dos presets de bioma. O catálogo ecológico já existente, sua visibilidade e os modos natural/variado/fantástico são preservados.
8. **Índices cartográficos** — a geração produz polígonos de continentes/ilhas, campos físicos codificados em Base64, divisões nacionais contíguas, biomas e pontos sugeridos para assentamentos. O pacote é preparado para validação e persistência.

## Geometria e resolução

A malha física usa raster latitude/longitude com amostras em vetores unitários da esfera. Não é uma icosfera, triangulação Delaunay esférica ou implementação do S2 Geometry. A representação é compatível com as projeções atuais do Hylex Maps, mas tem limitações de resolução e distorção próprias de uma rasterização latitude/longitude.

| Densidade | Resolução física |
|---|---:|
| Compacta | 128 × 64 |
| Padrão | 192 × 96 |
| Vasta | 256 × 128 |

A grade é armazenada em arrays compactos codificados em Base64. Rios, lagos, montanhas e florestas são armazenados como feições vetoriais. A versão física é identificada por `physical.version = 8` e `generator.algorithm = HYLEX-WORLD-ENGINE-8`.

## Divisões territoriais

A verificação de sobreposição usa primeiro caixas delimitadoras (broad phase) e só executa interseção exata de arestas quando as caixas se cruzam. Isso reduz o custo de validação de arquipélagos densos sem relaxar o critério geométrico.

As células de cada massa continental são repartidas por uma inundação multi-origem iniciada em centros administrativos distribuídos pela massa terrestre. Cada célula terrestre recebe um único proprietário, de modo que as regiões fiquem contíguas e cubram o território. Células internas a lagos podem permanecer administrativamente vinculadas ao território pai enquanto a hidrografia continua a desenhar a água.

Fragmentos insulares que caem dentro do contorno externo de um continente (por exemplo, uma ilha em lago interno) não são exportados como um segundo polígono top-level sobreposto.

Os pontos sugeridos de assentamento recebem uma pontuação simples baseada em elevação, umidade e precipitação. Eles não são uma simulação econômica ou demográfica completa.

## Execução

`public/world-generator.worker.js` contém a mesma base de funções geográficas do servidor e executa a geração no Web Worker do navegador. O cliente reporta progresso e envia `precomputedGeneration` tanto para prévia quanto para salvamento. `generateHylexWorld()` valida semente, escala, densidade, modo geográfico, biomas, dimensões dos arrays, polígonos, feições e pontos antes de devolver os dados persistíveis.

As rotas de prévia e salvamento exigem `precomputedGeneration`. Elas não executam o gerador pesado no Cloudflare Worker. O Web Worker do navegador não é um Workflow durável: fechar ou recarregar a página encerra a geração ativa; a mesma semente pode reconstruir o resultado.

## Persistência e compatibilidade

Não há migration nova. Os campos físicos são armazenados no `region_data_json` do mapa raiz em `world_maps`; os mapas filhos recuperam os dados físicos do pai quando selecionados. As tabelas existentes de regiões, biomas, assentamentos, civilizações, descobertas e demais dados do RPG permanecem responsáveis pelas entidades persistentes.

O leitor do Hylex Maps aceita dados físicos v7 e v8. Mundos existentes não são regenerados automaticamente.

## Limites conscientes

- As placas tectônicas, velocidades e interações são heurísticas determinísticas, não integração física de placas ao longo de eras geológicas.
- A erosão é uma aproximação térmica local em poucas passagens; não há solver de erosão fluvial de longo prazo.
- A atmosfera é um transporte zonal simplificado de umidade, não um modelo de circulação geral.
- As estradas existentes do visualizador ainda não usam um A* de custo topográfico completo. Distritos, ruas, quarteirões e edifícios de grande aproximação continuam sendo conteúdo cartográfico procedural do cliente e não são persistidos um a um no D1.
- Os resultados locais não substituem testes no runtime de Cloudflare Workers, nem um teste visual em navegador e validação D1 após deploy.
