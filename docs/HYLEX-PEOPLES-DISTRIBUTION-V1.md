# Hylex Peoples & Population Distribution v1 — Etapa 5

## Objetivo

Representar onde os povos vivem e como se distribuem pelo mundo sem reduzir a geografia étnica/cultural às cidades, países ou civilizações formalizadas. Um território político pode conter uma população predominante, minorias, diásporas e grupos móveis ao mesmo tempo.

## Modelo persistente

A migration `0025_world_population_distribution.sql` cria `world_population_regions`:

- `map_id`, `region_id`: mapa e território administrativo que contextualizam o registro; não definem exclusividade étnica.
- `civilization_id`: vínculo opcional com uma civilização organizada.
- `name`: nome próprio da área de presença populacional (por exemplo, Terras de X, Enclave de Y ou Rotas sazonais de Z).
- `race`, `subrace`: nomes provenientes do catálogo `race_subraces` ou definidos manualmente pelo Mestre.
- `distribution_type`: `indigenous`, `majority`, `minority`, `diaspora`, `nomadic`, `seasonal` ou `isolated`.
- `population_estimate`, `share_percent`: estimativa absoluta e participação local.
- `x`, `y`, `influence_radius`: centro e extensão cartográfica normalizados; círculos podem se sobrepor.
- `adaptation`, `culture_note`, `visibility`: contexto narrativo e controle de revelação.

## Geração

`worldGenerateTerritoryLore` lê as raças/sub-raças ativas no catálogo e seleciona uma população predominante com ponderação ambiental heurística. Em seguida gera de uma a duas comunidades minoritárias e, quando há outra raça disponível, uma diáspora. Em ambientes de estepe/campo/savana pode registrar uma presença nômade sazonal. O centro de cada grupo é mantido dentro do polígono territorial.

A geração é determinística pela semente de lore e nome do território, preservando a continuidade. A estimativa demográfica é narrativa e não deve ser interpretada como cálculo científico. A presença nômade é sobreposta e não soma participação percentual à população residente.

## Hylex Maps

A camada `Povos` renderiza círculos translúcidos de influência no mapa 2D e no globo D3. Cores são derivadas do nome da raça para manter consistência entre sessões. A lista administrativa permite criar, editar e excluir grupos, ajustar coordenadas, participação e visibilidade.

Jogadores recebem registros `public` e `hinted`; grupos `hinted` são apresentados como presença não identificada. Registros `hidden` e `secret` são entregues somente a Mestres.

## Atualização

Aplicar migrations em ordem, se ainda não executadas:

1. `0024_repair_missing_world_admin_tables.sql`
2. `0025_world_population_distribution.sql`

A migration 0025 é idempotente (`CREATE TABLE/INDEX IF NOT EXISTS`). Não reaplicar migrations anteriores já aplicadas. Mundos antigos continuam compatíveis; a distribuição populacional só aparece após geração de lore ou cadastro manual.
