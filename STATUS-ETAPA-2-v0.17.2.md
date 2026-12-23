# Status — Etapa 2 (v0.17.2)

**Etapa 2: EM ANDAMENTO — NÃO iniciar Etapa 3.**

Esta revisão melhora a leitura do relevo por altitude/vertente, reduz trabalho repetido durante a classificação dos vértices e torna a falha de inicialização WebGL recuperável sem perder o mapa 2D. O limite de resolução do renderer também é mais conservador em telas compactas.

**Ainda pendente:** inspeção visual real da orientação UV, costura do meridiano e polos; comportamento de fullscreen e resize; teste de desempenho em Android; validação do fallback com WebGL/CDN indisponível. O navegador conectado não estava disponível nesta execução, portanto não foi possível afirmar teste visual.

**Migrations:** nenhuma.
