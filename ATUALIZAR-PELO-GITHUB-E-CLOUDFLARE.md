# Atualizar Hylex Verse para v0.2.3 — GitHub + Cloudflare pelo navegador

Esta atualização é um redesenho da interface e da navegação. **Não há migration nova nem alteração nos bindings do Worker.**

## Antes de atualizar
1. Faça backup do D1 como boa prática.
2. Confirme que a v0.2.2 já está funcionando e que `0010_preferences_profile_covers.sql` foi aplicada, caso esteja usando fotos de perfil/capas e preferências.
3. Não reaplique migrations que já foram executadas.

## Atualizar os arquivos
1. Baixe e extraia o ZIP da v0.2.3.
2. No GitHub, substitua os arquivos do projeto pelos arquivos da pasta `hylex-verse-v0.2.3`.
3. **Preserve o `wrangler.toml` da sua instalação**, incluindo `database_id`, nome do Worker, binding D1, binding R2 `MEDIA` e secrets configurados na Cloudflare.
4. Não substitua os IDs nem recrie o banco D1 ou o bucket `hylex`.
5. Faça commit na branch conectada à Cloudflare.
6. Confirme o deploy em **Workers & Pages → Deployments**.

## O que conferir após publicar
- A barra lateral abre expandida, com ícones e nomes.
- O botão de menu recolhe a barra; no próximo clique ou quando fechada, ela pode ser reaberta.
- A busca do topo encontra páginas e módulos; `Ctrl+K` ou `Cmd+K` foca o campo.
- O seletor Cena/Card continua funcionando.
- O perfil de personagem mostra capa, retrato e painel lateral do inventário de acordo com as permissões existentes.
- Tema, cor personalizada e zoom salvos na v0.2.2 continuam funcionando.
- As imagens continuam sendo lidas/enviadas pelo Worker via R2 privado.

A área de notificações nesta versão apresenta apenas o estado vazio. O backend de notificações ainda não foi criado, portanto ela não inventa avisos ou eventos.

## Sem migration nova
A v0.2.3 não altera o D1. Se você já está na v0.2.2 com a migration 0010 aplicada, não execute SQL adicional.

