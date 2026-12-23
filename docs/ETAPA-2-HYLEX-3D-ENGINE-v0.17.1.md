# Etapa 2 — Hylex 3D Engine (v0.17.1)

**Status: EM ANDAMENTO.** Esta revisão implementa refinamentos de órbita, leitura visual de elevação e limpeza de recursos gráficos. Ainda não substitui a validação visual em navegador desktop e Android.

## Melhorias desta revisão

- Arrastar o globo agora deixa uma inércia orbital com desaceleração progressiva; a inclinação continua limitada para evitar virar o globo de forma instável.
- A malha recebe cores sutis por vértice conforme a elevação, sem substituir a textura de biomas, rios, lagos e fronteiras.
- O descarte do explorador libera também materiais, geometria da atmosfera e geometria/material do campo de estrelas, além da malha, textura e renderer.
- Os testes estáticos agora verificam amortecimento orbital, tintura de elevação e descarte de recursos.

## Ainda pendente para concluir a Etapa 2

1. Inspeção visual real da orientação UV, meridiano e polos.
2. Comparação da elevação com os rasters reais e ajuste de amplitude/normais conforme resultado visual.
3. Teste real de fullscreen e redimensionamento em desktop e Android.
4. Medição de desempenho em celular e eventual redução adaptativa de resolução/segmentos.
5. Verificação manual do carregamento Three.js/WebGL e do fallback quando a CDN/WebGL não está disponível.

## Banco de dados

Nenhuma migration nova; nenhum schema alterado.
