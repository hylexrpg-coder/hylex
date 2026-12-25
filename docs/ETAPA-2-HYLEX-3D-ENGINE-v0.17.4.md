# Etapa 2 — Hylex 3D Engine (v0.17.4)

## Escopo entregue

- Cena Three.js/WebGL com esfera de geometria real e deslocamento radial da malha pela elevação física.
- Textura cartográfica base com continentes, regiões, biomas, hidrografia e marcadores.
- Atmosfera, iluminação, campo de estrelas, câmera em perspectiva, órbita com amortecimento e zoom.
- Camada transparente independente para regiões especiais, áreas culturais e distribuição de povos.
- Alternância das camadas especiais e populacionais sem reconstruir a geometria do planeta.
- Filtragem de conteúdo oculto/secreto conforme a permissão de visualização.
- Fallback para o mapa 2D quando WebGL/CDN não está disponível.
- Limpeza de materiais, texturas e geometrias GPU ao desmontar o explorador.
- Proteção contra corrida entre a inicialização assíncrona do Three.js e uma escolha posterior do modo 2D.

## Limites e validação final

A implementação técnica está concluída. A inspeção visual real (UV, costura do meridiano, polos, relevo, fullscreen, resize e desempenho Android) foi intencionalmente agrupada na validação visual global, depois que todas as etapas forem concluídas. Ela não bloqueia a próxima etapa.

Nenhuma migration D1 é necessária.
