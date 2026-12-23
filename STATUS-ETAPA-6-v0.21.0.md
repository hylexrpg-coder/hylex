# Status — Etapa 6: Editor de Continentes e Territórios (v0.21.0)

**Implementação remota: concluída tecnicamente (v0.21.1).**

## Entregue
- Editor interativo sobre o mapa 2D, com desenho por cliques, arraste de vértices existentes, remoção de vértices, desfazer, limpar e aplicação ao formulário.
- Edição de contornos de continentes existentes, inclusive diretamente no mapa-pai, além da criação inicial.
- Exibição dos limites dos continentes filhos no mapa-pai e no globo.
- Criação manual de continentes com contorno opcional salvo em `world_maps.region_data_json.generator.boundary`.
- Criação de territórios com contorno fornecido pelo Mestre ou geometria procedural inicial.
- Edição do contorno e dos dados territoriais existentes sem trocar o ID do território.
- Validação de 3 a 200 vértices, coordenadas normalizadas, polígonos simples e contenção territorial no continente pai.
- Auditoria das mudanças e respeito às reservas administrativas do mapa.
- A geometria permanece em coordenadas geográficas do mundo, nunca em pixels de tela.

## Persistência
- Nenhuma migration criada.
- Reutiliza `world_maps.region_data_json` e `world_map_regions.polygon_json`.
- Os vínculos de biomas, civilizações, economia e camadas temáticas permanecem associados ao mesmo ID do território.

## Validação
- Inspeção estática das rotas, campos da interface, validação geométrica, escopo por mapa e auditoria.
- Teste contratual adicionado a `tests/world-geography-editor.test.cjs` e incluído em `npm run test:static`.
- A suíte Node não foi executada. Geração, persistência D1 e revisão visual ficam reservadas ao fechamento do roadmap.

## Publicação
Sem merge em `main`, sem deploy e sem publicação.
