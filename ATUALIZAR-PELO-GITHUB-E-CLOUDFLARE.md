# Atualizar Hylex Verse para v0.2.4 — Correção da barra lateral

Esta versão corrige o posicionamento da barra minimizada e mantém os controles de reabertura visíveis. **Não há migration nova e não é necessário executar SQL.**

## Atualização
1. Baixe e extraia o ZIP `hylex-verse-rpg-manager-v0.2.4.zip`.
2. No GitHub, substitua os arquivos do projeto pelo conteúdo da pasta `hylex-verse-v0.2.4`.
3. Preserve o `wrangler.toml` da sua instalação, incluindo `database_id`, Worker, D1, R2 `MEDIA` e secrets.
4. Faça commit na branch conectada à Cloudflare e confira o deploy em **Workers & Pages → Deployments**.
5. Depois da publicação, recarregue o site com `Ctrl+F5` para evitar CSS/JavaScript antigos no cache.

## O que testar
- Clique no botão do menu no cabeçalho: a barra deve minimizar sem deslocar os ícones para fora da tela.
- Na barra estreita, o botão superior com ícone de painel expande novamente o menu.
- O botão do cabeçalho também expande o menu minimizado ou reabre o menu fechado.
- Se houver muitos módulos para a altura da janela, somente o conteúdo da barra rola; o controle de expansão fica acessível.
- Redimensione a janela e confirme que a barra continua ancorada à esquerda.

## Banco
Sem migration nova. Não execute novamente as migrations anteriores.
