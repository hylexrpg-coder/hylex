# Etapa 10 — Validação técnica (pré-validação v0.25.1)

**Branch:** `feat/etapa-9-races-civilizations`  
**Versão de correção:** v0.25.1  
**Estado:** em andamento; validação nativa, D1 e visual aguardam o ambiente local do usuário.

## Correções aplicadas nesta execução

- Documentada a convenção de geometria canônica: coordenadas `x` e `y` finitas e normalizadas no intervalo `[0,1]`, sem persistência de pixels ou medidas dependentes do zoom.
- Corrigido o regex do teste de densidade do globo para reconhecer os valores reais `compact:[128,64]`, `standard:[192,96]` e `vast:[256,128]`.
- Incluídos `tests/world-generation.test.cjs` e `tests/world-map-geometry.test.cjs` em `npm run test:static`.
- Atualizados versão e cache-busting para v0.25.1.

## Evidências já disponíveis

- Os presets de densidade no servidor e Worker declaram 128×64, 192×96 e 256×128.
- Servidor e Worker alocam quatro planos sazonais, rotacionam os quatro planos junto com o raster e codificam o resultado no payload físico.
- A validação do payload exige exatamente quatro valores por célula para `seasonalTemperature`.
- A API de leitura restringe os dados administrativos completos ao Mestre e filtra informações públicas/ocultas nas respostas dos jogadores, conforme os contratos inspecionados.

## Pendências obrigatórias

- Executar `npm run test:static` com Node nativo; não foi executado nesta execução.
- Investigar a falha sazonal do harness isolado com Node nativo; o resultado do harness não é evidência conclusiva.
- Validar migrations 0029, 0030 e 0031 em banco D1 descartável/teste, sem aplicar ainda no banco definitivo.
- Exercitar APIs, persistência, concorrência, expiração e retomada de jobs.
- Validar navegador, toque, tela cheia, câmera, 2D, D3, WebGL, overlays e fallback.
- Confirmar visualmente progressão de detalhe, relevo, texturas e camadas.

## Limites desta pré-validação

Nenhuma migration foi executada. Nenhum deploy, merge, alteração de `main` ou workflow foi realizado. A Etapa 10 não está concluída.
