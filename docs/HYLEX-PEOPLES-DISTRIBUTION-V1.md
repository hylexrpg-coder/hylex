# Hylex Peoples & Population Distribution v1 — Etapa 9

## Objetivo

Representar onde os povos vivem e como se distribuem pelo mundo sem reduzir a geografia étnica/cultural às cidades, países ou civilizações formalizadas. Um território político pode conter uma população predominante, minorias, diásporas e grupos móveis ao mesmo tempo.

## Modelo persistente

A migration `0025_world_population_distribution.sql` cria `world_population_regions`:

- `map_id`, `region_id`: mapa e território administrativo que contextualizam o registro; não definem exclusividade étnica.
- `civilization_id`: vínculo opcional com uma civilização organizada.
- `name`: nome próprio da área de presença populacional.
- `race`, `subrace`: nomes provenientes do catálogo `race_subraces` ou definidos manualmente pelo Mestre.
- `distribution_type`: `indigenous`, `majority`, `minority`, `diaspora`, `nomadic`, `seasonal` ou `isolated`.
- `population_estimate`, `share_percent`: estimativa absoluta e participação local.
- `x`, `y`, `influence_radius`: centro e extensão cartográfica normalizados; círculos podem se sobrepor.
- `adaptation`, `culture_note`, `visibility`: contexto narrativo e controle de revelação.

## Geração

`worldGenerateTerritoryLore` lê as raças/sub-raças ativas no catálogo e seleciona uma população predominante com ponderação ambiental heurística. Em seguida gera comunidades minoritárias, diásporas e, quando as condições permitem, grupos nômades, sazonais e isolados. O centro de cada grupo é mantido dentro do polígono territorial; as áreas de influência podem atravessar fronteiras.

O módulo de seed `peoples` é independente, depende de `territories` e `biomes`, e pode ser regenerado na prévia sem trocar a seed principal. As revisões agora são aplicadas também à geração de lore no servidor, não apenas ao manifesto de seeds.

A prévia apresenta grupos populacionais e camadas culturais antes de o Mestre aprovar o mundo. A estimativa demográfica é narrativa e não deve ser interpretada como cálculo científico. Grupos nômades/sazonais/isolados não devem ser somados automaticamente à participação percentual residente.

## Hylex Maps

A camada `Povos` renderiza círculos translúcidos de influência no mapa 2D e no globo Three.js/WebGL. Cores são derivadas do nome da raça para manter consistência entre sessões. A lista administrativa permite criar, editar e excluir grupos, ajustar coordenadas, participação e visibilidade.

Jogadores recebem registros `public` e `hinted`; grupos `hinted` são apresentados como presença não identificada. Registros `hidden` e `secret` são entregues somente a Mestres.

## Compatibilidade e aplicação

A migration `0025_world_population_distribution.sql` é aditiva e permanece acumulada com as demais. **Não aplicar nem executar migrations antes da Etapa 12.** Mundos antigos continuam compatíveis; a distribuição populacional só aparece após geração de lore ou cadastro manual.
