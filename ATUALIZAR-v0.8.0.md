# Atualização Hylex Verse RPG Manager v0.8.0

## O que muda

A v0.8.0 implementa a Etapa 1 do HYLEX WORLD ENGINE 2.0: arquitetura geográfica em múltiplas escalas.

Hierarquia nova para mundos gerados a partir desta versão:

`Planeta → Continente/Ilha → País/Reino → Região geográfica → Área local`

- Regiões e áreas locais possuem nomes, IDs, polígonos, centro e estimativa de área.
- A geração é determinística pela semente.
- A hierarquia é persistida no `region_data_json` do mapa continental.
- A escala física declarada influencia a quantidade de subdivisões.
- A estrutura não depende do zoom e não transforma automaticamente uma região em cidade ou divisão política.

## Atualização

1. Substitua os arquivos do projeto pelos arquivos desta versão, preservando as configurações e os bindings já existentes.
2. Publique o Worker e os arquivos estáticos normalmente pelo fluxo de GitHub/Cloudflare já utilizado no projeto.
3. Limpe ou atualize o cache dos assets estáticos se o navegador continuar carregando o worker antigo.
4. Gere um mundo de teste com uma semente nova para validar as subdivisões.

## Banco de dados

**Nenhuma migration D1 é necessária.** A hierarquia é gravada no JSON de metadados já existente em `world_maps.region_data_json`.

## Compatibilidade

- Mundos existentes não são regenerados nem modificados.
- A malha física continua `version: 8`.
- A nova hierarquia é criada em mundos gerados com a v0.8.0.
- A exibição visual detalhada dessas camadas será integrada progressivamente nas etapas seguintes.

## Verificações executadas

- Sintaxe JavaScript do servidor e do Web Worker.
- Paridade entre geração no Web Worker e validação no servidor.
- Perfis compact, standard e vast.
- Modos islands e supercontinent.
- Presença de regiões e áreas locais, limites de quantidade e geometria.
- Limite do payload preparado para envio à API.

A validação de publicação, runtime Cloudflare e banco D1 continua dependendo do ambiente de produção.
