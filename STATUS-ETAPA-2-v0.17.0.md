# Hylex Maps — Status v0.17.0

- Etapa atual: **2 — Hylex 3D Engine**
- Status: **EM ANDAMENTO**
- Base: v0.16.3
- Entrega: primeira implementação de globo WebGL/Three.js real.
- Migrations: nenhuma nova; esquema preservado.

## Concluído nesta execução
- Integração dinâmica Three.js 0.180.0.
- Esfera 3D com textura cartográfica e iluminação.
- Deslocamento geométrico por raster de elevação, com fallback procedural.
- Rotação e inclinação reais do objeto 3D.
- Zoom por distância de câmera até 9×.
- Preservação do mapa 2D e descarte de recursos ao desmontar.

## Pendente
- Teste visual real em desktop e Android.
- Validar UVs, meridiano, polos, relevo, normais e fullscreen.
- Ajustar desempenho, câmera orbital e responsividade.
- Refinar detalhes e seleção geográfica.

## Próxima execução
Continuar a Etapa 2: validar a renderização no navegador e corrigir os problemas visuais/funcionais encontrados. Não avançar para a Etapa 3.
