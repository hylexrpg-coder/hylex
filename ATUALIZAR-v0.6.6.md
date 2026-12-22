# Atualização Hylex Verse v0.6.6 — Hylex Maps multiescala

## O que mudou

Esta versão aprofunda a geração geográfica e a visualização do Hylex Maps. A semente determina continentes, ilhas e as subdivisões administrativas. Conforme o mapa recebe zoom, o cliente gera em lotes estados/províncias, distritos, cidades, vilas, reinos, ruas, estradas, quarteirões e construções. O limite do mapa plano foi ampliado para 16.000%. A textura é reconstruída para a área visível em oito resoluções, em vez de apenas ampliar um único bitmap.

Ilhas isoladas também entram na geração de detalhes. Linhas, nomes e marcadores mantêm dimensões legíveis durante o zoom; casas e quarteirões mantêm dimensões geográficas. A geração é determinística: a mesma semente e a mesma região produzem os mesmos detalhes ao retornar.

## Banco de dados

Nenhuma migration necessária. Nenhuma tabela ou coluna foi adicionada. As camadas cartográficas de estados, distritos, localidades, ruas, quarteirões e construções são geradas no visualizador e não são entidades persistentes no D1. Assentamentos e marcadores já cadastrados continuam sendo carregados dos dados do Hylex World.

## Aplicação

1. Use este ZIP completo como base da atualização.
2. Substitua os arquivos do projeto, preservando secrets, bindings e configurações do Worker.
3. Quando decidir publicar, faça o deploy pelo seu fluxo habitual.
4. Abra Mundo e Mapas, entre em um mundo com uma semente definida, aproxime o mapa e aguarde as camadas progredirem. A interface permanece navegável enquanto os lotes são processados.

Não execute SQL para esta atualização.

## Validação local

- `node --check src/index.js`
- `node --check public/app.js`
- `node tests/world-generation.test.cjs` — 12 combinações de densidade/geografia, determinismo, continentes/ilhas sem sobreposição, países contidos na costa e cobertura territorial.
- `node tests/world-map-geometry.test.cjs` — sete formatos de geometria e entradas malformadas.

O teste automatizado de navegador não pôde ser executado neste ambiente. Estes testes não substituem a validação do site, Worker e D1 publicados. A versão ainda não foi publicada no GitHub ou Cloudflare.
