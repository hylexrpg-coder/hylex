# Status — Etapa 4: Sistema de Seeds por Módulo (v0.19.0)

**Estado da implementação remota: concluída.** A etapa estabelece o contrato de seeds por módulo que será consumido pela Etapa 5.

## Entregue
- Derivação determinística por seed raiz, módulo e escopo.
- Manifesto v1 com 12 módulos e suas dependências.
- Streams independentes integrados à geologia, hidrologia, clima, máscara continental, biomas, nomes continentais, territórios, regiões geográficas, âncoras de assentamentos e lore inicial.
- Paridade da implementação no servidor e no Worker.
- Validação do servidor recalcula o manifesto com base na seed principal.
- Persistência do manifesto nos metadados do mapa principal e mapas-filhos.
- Identificação do gerador atualizada para `HYLEX-WORLD-ENGINE-12-MODULE-SEEDS`.
- Teste automatizado dedicado incluído em `npm run test:static`.

## Banco de dados
Nenhuma migration necessária. O manifesto utiliza o campo JSON já existente `world_maps.region_data_json`.

## Validação
- Inspeção estática dos pontos de integração e persistência realizada.
- Teste automatizado criado, mas não executado nesta etapa.
- Execução Node, validação visual e teste integrado ficam reservados ao encerramento do roadmap, conforme combinado.

## Limites desta etapa
A interface de seleção de módulos, prévia/aprovação e regeneração seletiva operacional pertence à Etapa 5. Esta etapa entrega a fundação determinística e persistente necessária para ela.

## Publicação
Sem merge em `main`, sem deploy e sem publicação.
