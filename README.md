# Hylex Verse RPG Manager v0.1.5

Pacote de atualização para o Worker e o frontend já instalados.

Leia primeiro `ATUALIZAR-PELO-GITHUB-E-CLOUDFLARE.md`. A migration `0002_temporary_passwords.sql` precisa ser aplicada uma única vez no D1 antes de publicar o novo `src/index.js`.

Este pacote não inclui `wrangler.toml` intencionalmente, para preservar o `database_id` já configurado na conta Cloudflare.

Os ícones são SVG inline, definidos no `public/app.js`; nenhuma fonte de ícones ou pacote externo precisa ser instalado.
