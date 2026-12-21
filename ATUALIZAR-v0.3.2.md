# Atualização v0.3.2

1. Faça backup do D1 antes de atualizar.
2. Substitua os arquivos do projeto pelos arquivos deste pacote no GitHub, preservando `wrangler.toml`, bindings e secrets.
3. Execute `migrations/0016_rules_library_categories.sql` uma única vez no Console do D1, depois das migrations anteriores.
4. Publique o Worker e recarregue o site com atualização forçada para renovar os arquivos em cache.

## Acesso do Conselheiro à biblioteca
O acesso de edição é concedido ao usuário que tenha um cargo funcional ativo chamado `Conselheiro` ou `Conselho` vinculado no HAREX BANK (modo Card). O Mestre continua com acesso total. Isso não transforma o Conselheiro em administrador geral da plataforma.

## HAREX BANK
A correção trata o erro de JavaScript `form.id.includes is not a function` que ocorria ao preparar formulários na página do banco.
