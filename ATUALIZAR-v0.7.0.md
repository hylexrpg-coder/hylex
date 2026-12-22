# Atualização Hylex Verse v0.7.0 — HYLEX WORLD ENGINE

## O que esta versão muda

A v0.7.0 substitui o gerador radial de continentes por uma nova geração geográfica procedural determinística. O planeta é construído a partir de placas tectônicas aproximadas, campos de elevação, separação de crosta continental/oceânica, fragmentos insulares, drenagem, clima simplificado, biomas e divisões territoriais contíguas.

O novo arquivo `public/world-generator.worker.js` é obrigatório. Ele executa as oito fases geográficas em uma thread separada do navegador e envia atualizações de progresso para a interface. A prévia e o salvamento usam o mesmo pacote calculado. O servidor valida a geração recebida e salva os dados geográficos no mapa raiz para que o mapa 2D e o globo usem a mesma fonte.

## Como atualizar

1. Faça uma cópia de segurança do projeto e do D1 antes de publicar.
2. Use o ZIP completo v0.7.0 como atualização.
3. Substitua os arquivos da aplicação, incluindo `src/index.js`, `public/app.js`, `public/styles.css`, `public/index.html` e, obrigatoriamente, o novo `public/world-generator.worker.js`.
4. Preserve as configurações reais do seu ambiente: `wrangler.toml`, `database_id`, bindings D1/R2, secrets, variáveis e regras Cron que já existirem. Não substitua sua configuração de produção por snippets de exemplo.
5. Publique pelo seu fluxo habitual somente quando decidir atualizar o GitHub/Cloudflare.
6. Abra o site, faça uma atualização forçada (`Ctrl + F5`) e entre em **Mundo e Mapas → Gerar Mundo**.
7. Comece com densidade **Padrão** para conferir a primeira geração. A interface mostra as oito fases e só permite salvar depois de a preparação terminar e a API validar o resultado.

## Banco de dados

Nenhuma migration é necessária. Não execute SQL nesta atualização. Nenhuma tabela ou coluna nova foi adicionada. A versão física do gerador é guardada dentro do `region_data_json` já existente em `world_maps`. Os mundos antigos permanecem intactos e continuam sendo lidos pelo renderizador compatível com a versão física 7.

## Requisitos e limites operacionais

- O navegador precisa oferecer Web Workers e permitir carregar o arquivo same-origin `/world-generator.worker.js`. O arquivo deve ser publicado exatamente em `public/world-generator.worker.js`.
- A geração roda no navegador, não em uma fila durável do Cloudflare. Fechar ou recarregar a página durante o cálculo encerra aquela geração; basta iniciá-la novamente com a mesma semente para reconstruir os mesmos dados.
- O servidor aceita a prévia e o salvamento somente quando recebe o pacote pré-calculado pelo Web Worker. Isso evita executar o cálculo geográfico pesado dentro de uma única requisição do Cloudflare Worker.
- O gerador é tectônico/climático inspirado, não uma simulação científica exata. A malha física é um raster latitude/longitude em coordenadas esféricas, não uma icosfera geodésica.
- Estados, distritos, ruas e construções de zoom continuam sendo camadas cartográficas procedurais do visualizador; esta versão não persiste cada tile ou construção individualmente no D1 nem calcula ainda toda estrada por A* de custo topográfico.

## Testes locais realizados

Executados na pasta do projeto:

```bash
node --check src/index.js
node --check public/app.js
node --check public/world-generator.worker.js
node tests/world-generation.test.cjs
node tests/world-map-geometry.test.cjs
node tests/world-engine-worker.test.cjs
```

Os testes cobrem 12 combinações de densidade/distribuição, determinismo, continentes e ilhas sem sobreposição, contenção e cobertura territorial, partições de zoom, sete formatos de geometria, dados malformados, reutilização das feições físicas v8, paridade entre o Web Worker e a validação do servidor em três resoluções, as oito etapas de progresso, validação de payload, modo ilhas e modo supercontinente.

Esses são testes locais. Não representam um deploy nem validam o ambiente Cloudflare/D1 publicado. A v0.7.0 ainda não foi publicada no GitHub ou Cloudflare.
