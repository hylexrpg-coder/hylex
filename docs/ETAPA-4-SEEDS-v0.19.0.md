# Etapa 4 — Sistema de Seeds por Módulo

## Objetivo
Estabelecer uma identidade determinística para cada subsistema do mundo, sem alterar a seed principal escolhida pelo Mestre. A estrutura é a base para que a etapa seguinte possa pré-visualizar, aprovar e regenerar somente os módulos selecionados.

## Contrato v1
- A seed principal permanece como identidade do mundo.
- Cada módulo recebe uma seed derivada da combinação da seed principal, identificador do módulo e escopo.
- A derivação usa o algoritmo `fnv1a32x2-scoped-v1`, é estável e igual no servidor e no Worker.
- Seeds de módulos diferentes e escopos diferentes são independentes.
- O manifesto declara versão, algoritmo, seed raiz, seeds e dependências.
- O servidor recalcula o manifesto ao validar a prévia; não confia em seeds de módulo enviadas pelo cliente.
- O manifesto é persistido em `region_data_json.generator.module_seeds` no mapa principal e nos mapas-filhos.

## Módulos registrados
| Módulo | Dependências |
|---|---|
| Geologia | — |
| Hidrologia | Geologia, clima |
| Clima | Geologia |
| Continentes | Geologia |
| Territórios | Continentes |
| Regiões geográficas | Territórios |
| Biomas | Clima, geologia |
| Assentamentos | Territórios, clima, biomas |
| Civilizações | Territórios, assentamentos |
| Ecologia | Biomas, clima |
| Culturas | Civilizações, assentamentos |
| Descobertas | Civilizações, ecologia |

## Integração nesta etapa
- Geologia, hidrologia, clima, máscara continental, biomas, nomes continentais, partição territorial, regiões geográficas, âncoras de assentamentos e geração inicial de lore já consultam streams derivados por módulo.
- O payload preparado inclui `moduleSeeds`.
- A validação do servidor reconstrói o manifesto a partir da seed raiz.
- O mapa salvo registra `module_seed_version`, `module_seed_algorithm` e `module_seeds`.
- A identidade do gerador foi elevada para `HYLEX-WORLD-ENGINE-12-MODULE-SEEDS`.

## Compatibilidade e limites
- Mundos existentes sem manifesto continuam legíveis; não é necessário migrá-los.
- Nenhuma tabela ou coluna D1 foi adicionada.
- A etapa 4 prepara o contrato e separa streams usados na geração. A interface de prévia/aprovação e a regeneração seletiva operacional pertencem à Etapa 5.
- A validação visual e integrada permanece reservada ao encerramento do roadmap.
