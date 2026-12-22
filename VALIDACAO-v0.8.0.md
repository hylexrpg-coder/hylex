# Validação local — v0.8.0

## Aprovado

- `node --check src/index.js`
- `node --check public/app.js`
- `node --check public/world-generator.worker.js`
- `node tests/world-engine-worker.test.cjs`
  - worker e servidor geram/validam o mesmo pacote;
  - densidades compact, standard e vast;
  - modos islands e supercontinent;
  - hierarquia de regiões geográficas e áreas locais;
  - limite de tamanho do payload preparado;
  - rejeição de semente/opções alteradas.
- `node tests/world-map-geometry.test.cjs`
  - formatos geométricos e dados malformados;
  - integração com relevo/hidrologia física v8.

## Não concluído nesta execução

`node tests/world-generation.test.cjs` excedeu o limite de execução disponível nesta sessão. Não foi contado como aprovado. Os cenários de geração e paridade mais relevantes foram exercitados pelo teste dedicado do Web Worker acima.

## Não validado

- Deploy GitHub/Cloudflare.
- Execução em runtime Cloudflare Workers.
- Persistência real no D1 e visualização em navegador publicado.

Nenhuma migration D1 foi criada ou executada.
