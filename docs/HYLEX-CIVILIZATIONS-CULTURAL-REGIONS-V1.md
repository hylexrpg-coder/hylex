# Hylex World — Civilizations & Cultural Regions v1

## Objetivo
A Etapa 6 aprofunda as civilizações existentes e separa influência cultural de soberania política. Países/reinos continuam registrados em `world_map_regions`; culturas são feições próprias, sobreponíveis e com alcance independente.

## Dados
`world_cultural_regions` armazena nome, identidade cultural, idioma, religião, tradições (JSON), alcance (`local`, `regional`, `transregional`, `diaspora`), polígono normalizado, visibilidade, descrição pública e notas do Mestre. O vínculo com civilização e região é opcional.

## Geração e seeds
- O módulo `civilizations` possui seed independente e depende da geografia territorial; a associação a povos e assentamentos não é obrigatória.
- O módulo `cultures` possui seed independente e depende de civilizações e povos, mas não exige vínculo com uma cidade ou soberania.
- Além de culturas locais, a geração cria áreas culturais transregionais sem `region_id` ou `civilization_id`, capazes de atravessar fronteiras políticas.
- A revisão de cada módulo é aplicada no momento em que o lore é gerado no servidor; regenerar povos, civilizações ou culturas altera o módulo escolhido e seus dependentes, preservando a seed principal.
- A prévia apresenta civilizações, populações, áreas culturais e regiões especiais antes da aprovação do mundo.
- Idioma, religião e tradições são rascunhos procedurais que o Mestre pode revisar; não são fatos canônicos imutáveis.

## Mapa
O mapa 2D e o globo Three.js/WebGL exibem as áreas culturais com preenchimento violeta discreto e contorno tracejado. Podem se sobrepor a países, biomas e regiões especiais. A visibilidade `hidden` e `secret` é filtrada antes dos dados chegarem a jogadores; `hinted` apresenta somente uma pista genérica.

## Administração
O Mestre pode criar áreas com polígonos JSON de 3 a 120 pontos, editar os dados culturais e remover registros. Coordenadas são normalizadas para o intervalo 0–1. O vínculo político não é obrigatório.

## Compatibilidade e limites
- Migrations acumuladas: `0025_world_population_distribution.sql` e `0026_world_cultural_regions.sql`.
- Nenhum registro antigo é alterado ou regenerado.
- Polígonos gerados são aproximações cartográficas, não limites geodésicos ou etnográficos científicos.
- A geração cultural automática é uma primeira camada; cronologias profundas, famílias linguísticas, difusão cultural histórica e simulação de assimilação/migração ficam para etapas futuras.
- **Não aplicar nem executar migrations antes da Etapa 12.**
