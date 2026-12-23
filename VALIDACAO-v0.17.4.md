# Validação v0.17.4

## Verificações estáticas executadas nesta revisão

- Engine Three.js carregada sob demanda.
- WebGLRenderer e geometria esférica real presentes.
- Elevação física aplicada aos vértices da esfera.
- Tintura de vértices usa o valor de altitude correspondente.
- Altitudes inválidas e vértices oceânicos mantêm tintura neutra.
- Camada de overlay 3D independente criada e atualizada por CanvasTexture.
- Controles de povos e regiões especiais atualizam o overlay.
- Regiões especiais, culturais e populações ocultas/secretas são filtradas para quem não tem permissão.
- Recursos GPU do overlay são liberados no descarte da cena.
- Fallback 2D permanece disponível se a inicialização WebGL falhar.
- Solicitações assíncronas antigas de troca de modo são invalidadas ao voltar ao mapa 2D.
- A inicialização da engine não esconde prematuramente o Canvas 2D.

Resultado: 18/18 verificações estáticas passaram nesta revisão.

## Testes do repositório

O contrato de regressão `tests/world-globe-3d-engine.test.cjs` agora contém 39 assertions. Elas foram atualizadas, mas a suíte Node não foi executada nesta sessão: o ambiente não tinha checkout local do repositório. Não foi acionado GitHub Actions.

## Validação visual

Adiada por decisão do projeto para uma revisão global após a conclusão de todas as etapas. Inclui WebGL real, orientação UV, costura do meridiano, polos, relevo, fullscreen, redimensionamento e desempenho em Android.

## Banco de dados

Nenhuma migration nova.
