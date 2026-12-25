# Status — Etapa 2 (v0.17.4)

**Etapa 2: IMPLEMENTAÇÃO TÉCNICA CONCLUÍDA.** Não há necessidade de migration.

Esta revisão corrige uma condição de corrida na troca de modos: se o usuário retornar ao mapa 2D enquanto a inicialização assíncrona do Three.js ainda está em andamento, a conclusão atrasada não pode mais forçar a interface de volta ao globo. A inicialização também não oculta o Canvas 2D antes de a troca para o globo ser efetivamente confirmada.

A branch contém a engine WebGL, geometria esférica com deslocamento por elevação, textura cartográfica, atmosfera, órbita amortecida, zoom, fallback 2D, camadas independentes de regiões especiais/culturais/populações, filtragem de conteúdo oculto/secreto e descarte de recursos GPU.

**Validação visual:** deliberadamente adiada para a revisão visual global, depois de concluídas todas as etapas do projeto. Não bloqueia o início da próxima etapa.

**Validação automatizada nesta revisão:** 18 verificações estáticas do código passaram; o arquivo de regressão foi ampliado para 39 assertions. A suíte Node completa não foi executada nesta sessão, pois não havia checkout local do repositório disponível. Não houve execução de GitHub Actions.

**Publicação:** nenhuma. A branch ainda não foi integrada à main e não houve deploy.
