# Hylex World — Special Regions v1

## Objetivo
Representar áreas com propriedades excepcionais sem confundi-las com biomas, culturas, povos ou fronteiras políticas. Uma região especial possui geometria própria, pode atravessar vários países e se sobrepor a biomas, culturas, populações e outras camadas.

## Tipos suportados
- `anomaly`: anomalia genérica;
- `cursed`: área amaldiçoada;
- `divine` / `demonic`: influência divina ou demoníaca;
- `spatial_distortion`: distorção espacial;
- `dimensional_overlap`: sobreposição dimensional;
- `forbidden`: terra proibida;
- `temporal`: fenômeno temporal;
- `sacred`: área sagrada;
- `corrupted`: área corrompida;
- `physical_law`: leis físicas alteradas;
- `other`: categoria personalizada.

## Dados
`world_special_regions` registra mapa e território opcional, nome, tipo, escala (`local`, `regional`, `continental`, `global`), intensidade (0–100), perigo (0–10), polígono normalizado, `rules_json`, `effects_json`, condições de entrada, visibilidade, descrição pública e notas do Mestre.

## Geração procedural — implementada
- O módulo de seed independente `special_regions` está registrado em `WORLD_SEED_MODULES`, com dependências de continentes, biomas, clima, povos e culturas.
- A geração usa seed derivada do módulo e do escopo do continente/ilha; revisões do módulo são aplicadas na prévia e na aprovação.
- A geração é executada no servidor e inclui continentes e ilhas. Os polígonos são selecionados dentro da geometria da massa terrestre e não são cópias de países ou biomas.
- O contexto ambiental considera biomas, sinais climáticos, povos e culturas. A geometria pode atravessar fronteiras políticas porque não é limitada ao polígono de um território administrativo.
- A prévia inclui as regiões especiais antes da aprovação do mundo. O Mestre pode criar, editar e excluir regiões manualmente.

## Hylex Maps
A camada Especial aparece no mapa procedural 2D e no globo Three.js/WebGL, com preenchimentos e contornos diferenciados por tipo. O botão **Especiais** controla a visibilidade sem alterar outras camadas. Mapas ilustrados também recebem o overlay vetorial.

## Privacidade
O Mestre recebe todos os registros. Jogadores recebem somente `public` e `hinted`; para `hinted`, nome, tipo, intensidade e perigo são anonimizados. `hidden` e `secret` não são enviados.

## Administração e API
- `POST /api/world/special-regions` — criar;
- `PATCH /api/world/special-regions/:id` — editar;
- `DELETE /api/world/special-regions/:id` — excluir.

As operações exigem papel `master`, validam mapa e território e registram auditoria. Geometrias são limitadas a 120 pontos e coordenadas normalizadas entre 0 e 1.

## Limites da versão
- `rules_json` e `effects_json` são metadados configuráveis; a versão atual não aplica automaticamente modificadores a fichas, atributos, combate ou simulação física.
- A geração cria regiões e descrições/efeitos propostos, mas o Mestre precisa definir ou aprovar efeitos mecânicos.
- A inspeção visual real permanece reservada à Etapa 12.
