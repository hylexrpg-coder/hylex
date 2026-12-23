# Status — Etapa 2 (v0.17.3)

**Etapa 2: EM ANDAMENTO — NÃO iniciar Etapa 3.**

Esta revisão corrige um defeito de escopo no cálculo de cores do terreno: o loop de tintura agora lê `heights[i]`, o valor de altitude correspondente ao vértice atual. Também foi estabilizado o fallback de tela cheia e incluído `100vh` como compatibilidade anterior a `100dvh`.

**Validações automatizadas:** sintaxe dos três arquivos JavaScript; contrato estático da engine 3D; Worker de geração; geometria física; geração de mundos (12 perfis e partição multiescala); progresso de exploração; regiões especiais; exclusão de mapas. Todos passaram nesta execução.

**Inspeção visual:** tentada com Chromium headless, mas o ambiente não conseguiu inicializar EGL/ANGLE/WebGL (sem display/driver disponível), portanto não foi possível validar a aparência do globo. Continua pendente inspeção visual em navegador com WebGL funcional, incluindo UV, costura do meridiano, polos, fullscreen/redimensionamento e desempenho Android.

**Migrations:** nenhuma.
