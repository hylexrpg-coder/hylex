# Etapa 2 — Hylex 3D Engine (v0.17.0)

**Status: EM ANDAMENTO — primeira implementação da esfera 3D concluída; validação visual e refinamentos pendentes.**

## Implementado nesta execução

- Adicionada integração dinâmica com Three.js 0.180.0 via CDN jsDelivr.
- Criada cena WebGL independente da visualização cartográfica 2D.
- O globo utiliza `SphereGeometry` (256 × 160 segmentos), material físico, iluminação hemisférica/direcional e atmosfera.
- Os polígonos de terra, biomas, fronteiras, regiões especiais, rios, lagos e marcadores são compostos em uma textura equiretangular aplicada à esfera.
- Quando existe raster físico, a elevação é amostrada e desloca os vértices da geometria esférica. Quando não existe, usa-se relevo procedural determinístico como fallback.
- Rotação horizontal e inclinação vertical agora alteram a orientação de um objeto 3D real.
- Zoom por roda e pinça controla a distância da câmera; escala interna ampliada até 9× (sem o antigo limite de 420%).
- O mapa 2D existente foi preservado e continua sendo uma visualização separada.
- A cena WebGL é descartada ao desmontar o explorador.

## Limitações conhecidas desta primeira implementação

- A dependência Three.js é carregada dinamicamente de `https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js`; o primeiro acesso ao globo requer conectividade com a CDN.
- Não foi possível validar renderização visual em navegador real nesta execução. A disponibilidade de WebGL, desempenho em Android e comportamento de tela cheia precisam ser verificados na próxima execução.
- A textura equiretangular é gerada em resolução fixa de 2048 × 1024. Texturas multirresolução/LOD e tiles planetários ficam para refinamentos posteriores da Etapa 2/Etapa 4.
- O relevo geométrico usa o raster físico existente e uma amplitude inicial conservadora. A calibração vertical, normais, costuras e polos precisam de inspeção visual.
- Marcadores são incorporados à textura nesta primeira passagem; não são ainda objetos 3D independentes com seleção e rótulos em profundidade.
- A engine 3D ainda não implementa controles de órbita com damping, picking geográfico, LOD de malha ou carregamento por tiles.

## Contrato de coordenadas

- Dados geográficos existentes continuam em coordenadas normalizadas: `x` de 0 a 1 representa longitude e `y` de 0 a 1 representa latitude do norte ao sul.
- Polígonos e dados físicos não são regravados nem migrados.
- A engine consome `config.landPolygons`, `config.biomes`, `config.regions`, `config.specialRegions`, `config.markers`, `config.physical` e feições procedurais já produzidas pelo motor atual.

## Dependências e migrations

- Nenhuma migration nova.
- Nenhuma alteração no esquema do banco.
- Three.js é importado apenas ao abrir o modo globo; o mapa 2D não depende da biblioteca.

## Próximas tarefas obrigatórias da Etapa 2

1. Testar visualmente em navegador desktop e Android real.
2. Confirmar orientação UV, continuidade da textura no meridiano e comportamento dos polos.
3. Calibrar a elevação com o raster real e corrigir eventuais artefatos de normais/costura.
4. Garantir que redimensionamento e fullscreen mantenham o viewport correto.
5. Avaliar desempenho e ajustar resolução/segmentação para dispositivos móveis.
6. Implementar controles orbitais com amortecimento e limites de câmera consistentes.
7. Só considerar Etapa 2 concluída após os testes visuais e funcionais.
