# Hotfix Hylex Verse v0.1.3 — cadastro inicial do Mestre

Este pacote corrige três pontos:

1. Remove o atributo HTML `pattern` do usuário, que disparava erro no navegador com o novo modo de expressões regulares `v`. A validação continua no Worker.
2. Faz `/api/status` verificar as tabelas necessárias para o primeiro cadastro e mostrar as tabelas ausentes.
3. Captura falhas inesperadas em `/api/setup`, registra no log um `diagnosticId` e retorna um código de diagnóstico sem expor senha ou segredo.
4. Adiciona `favicon.svg` para evitar 404 de favicon em navegadores que usem o ícone declarado.

## Como aplicar somente pelo GitHub

No repositório existente, substitua estes arquivos pelos arquivos equivalentes deste pacote:

- `src/index.js`
- `public/app.js`
- `public/index.html`

E adicione:

- `public/favicon.svg`

Faça um Commit changes. A Cloudflare Workers Builds deve publicar automaticamente.

**Importante:** não substitua `wrangler.toml` nem altere o `database_id` que já foi corrigido no repositório. Este hotfix não inclui configuração do D1.

## Depois da publicação

1. Recarregue a página com Ctrl+F5.
2. Abra `https://hylex.hylexrpg.workers.dev/api/status`.
3. Confira `schemaReady`, `missingTables` e `bootstrapConfigured`.
4. Tente criar o administrador novamente.
5. Se retornar `SETUP_INTERNAL_ERROR`, copie apenas o `diagnosticId` e procure o mesmo ID em Workers → Observability/Logs. Não compartilhe o valor de BOOTSTRAP_SECRET ou a senha.

O status deve retornar `schemaReady: true` e `missingTables: []` antes do primeiro cadastro.
