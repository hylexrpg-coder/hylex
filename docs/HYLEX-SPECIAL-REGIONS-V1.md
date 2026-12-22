# Hylex World — Special Regions v1

## Objetivo
Representar áreas com propriedades excepcionais sem confundi-las com biomas, culturas, povos ou fronteiras políticas. Uma região especial possui geometria própria e pode atravessar ou se sobrepor a qualquer uma dessas camadas.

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
`world_special_regions` registra mapa e território opcional, nome, tipo, escala (`local`, `regional`, `continental`, `global`), intensidade (0–100), perigo (0–10), polígono normalizado (3–120 pontos), `rules_json`, `effects_json`, condições de entrada, visibilidade, descrição pública e notas do Mestre.

## Hylex Maps
A camada Especial aparece no mapa procedural 2D e no globo D3, com preenchimentos e contornos diferenciados por tipo. O botão **Especiais** controla a visibilidade sem alterar outras camadas. Mapas ilustrados também recebem o overlay vetorial.

## Privacidade
O Mestre recebe todos os registros. Jogadores recebem somente `public` e `hinted`; para `hinted`, nome, tipo, intensidade e perigo são anonimizados. `hidden` e `secret` não são enviados.

## Administração e API
- `POST /api/world/special-regions` — criar;
- `PATCH /api/world/special-regions/:id` — editar;
- `DELETE /api/world/special-regions/:id` — excluir.

Todas as operações exigem papel `master`, validam mapa e território e registram auditoria. Geometrias são limitadas a 120 pontos e coordenadas normalizadas entre 0 e 1.

## Limites da versão
`rules_json` e `effects_json` são metadados configuráveis; a v1 não aplica automaticamente modificadores a fichas, atributos, combate ou simulação física. As regiões são cadastradas manualmente pelo Mestre, sem geração procedural automática. Isso evita introduzir conteúdo canônico não aprovado.
