# Hylex World — Civilizations & Cultural Regions v1

## Objetivo
A Etapa 6 aprofunda as civilizações existentes e separa influência cultural de soberania política. Países/reinos continuam registrados em `world_map_regions`; culturas são feições próprias, sobreponíveis e com alcance independente.

## Dados
`world_cultural_regions` armazena nome, identidade cultural, idioma, religião, tradições (JSON), alcance (`local`, `regional`, `transregional`, `diaspora`), polígono normalizado, visibilidade, descrição pública e notas do Mestre. O vínculo com civilização e região é opcional.

## Geração
A geração de lore cria uma área cultural para cada civilização procedural criada no território. O polígono é irregular, usa centro populacional local e tem escala menor que o território político. Idioma, religião e tradições são rascunhos procedurais que o Mestre deve revisar; não são fatos canônicos imutáveis.

## Mapa
O mapa 2D e o globo D3 exibem as áreas culturais com preenchimento violeta discreto e contorno tracejado. Podem se sobrepor. A visibilidade `hidden` e `secret` é filtrada antes dos dados chegarem a jogadores; `hinted` apresenta somente uma pista genérica.

## Administração
O Mestre pode criar áreas com polígonos JSON de 3 a 120 pontos, editar os dados culturais e remover registros. Coordenadas são normalizadas para o intervalo 0–1. O vínculo político não é obrigatório.

## Compatibilidade e limites
- Migration nova: `0026_world_cultural_regions.sql`.
- Nenhum registro antigo é alterado ou regenerado.
- Polígonos gerados são aproximações cartográficas, não limites geodésicos ou etnográficos científicos.
- A geração cultural automática é uma primeira camada; cronologias profundas, famílias linguísticas, difusão cultural histórica e simulação de assimilação/migração ficam para etapas futuras.
