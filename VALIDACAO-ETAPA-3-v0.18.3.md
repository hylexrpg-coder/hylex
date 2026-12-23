# Validação — Etapa 3 (v0.18.3)

## Inspeções estáticas realizadas
- Confirmada igualdade textual do bloco de cálculo climático v2 entre `src/index.js` e `public/world-generator.worker.js`.
- Confirmada igualdade textual da função `worldV8ValidateClimateContract` entre servidor e Worker.
- Conferidos os pontos de chamada da validação antes de aceitar payloads preparados.
- Conferida a presença das camadas climáticas, do cache, da legenda e dos caminhos de renderização 2D/WebGL/D3 no cliente.
- Conferida a inclusão de testes para rasters ausentes, metadados inconsistentes, downgrade/identidade do modelo e compatibilidade legada.
- Conferida a inclusão de cobertura para intensidade global dos ventos em terra e oceano.

## Testes automatizados preparados
`npm run test:static` executa:
- `tests/world-globe-3d-engine.test.cjs`
- `tests/world-engine-worker.test.cjs`

Os testes foram atualizados, mas **não foram executados neste ambiente**. Portanto, não há resultado de execução Node a declarar.

## Validação adiada para o fechamento do roadmap
- Execução da suíte Node.
- Geração real nas três densidades e persistência D1.
- Teste integrado do navegador e do Worker.
- Revisão visual de todas as camadas no mapa 2D, globo D3 e globo WebGL.
- Verificação de desempenho com dados reais e dispositivos móveis.

Não há solicitação de execução ao usuário durante as etapas intermediárias.
