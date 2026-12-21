# Diagnóstico do cadastro do Mestre — Hylex Verse v0.1.2

## 1. Primeiro teste, sem ferramentas de desenvolvedor

Abra diretamente no navegador:

`https://SEU-WORKER.workers.dev/api/status`

A resposta deve ser um JSON parecido com:

```json
{
  "initialized": false,
  "academyUrl": "https://...",
  "bootstrapConfigured": true
}
```

- `bootstrapConfigured: false`: o Worker não recebeu o secret. Abra o Worker na Cloudflare → **Settings** → **Variables and Secrets** → **Add** → **Secret**. Nome: `BOOTSTRAP_SECRET`. Valor: uma sequência longa criada por você. Salve/publica a configuração e atualize `/api/status` até aparecer `true`.
- `bootstrapConfigured: true`: o secret está disponível no Worker. Na página inicial, no campo **Segredo inicial**, digite exatamente o mesmo valor. Não é a senha de login.
- `initialized: true`: já existe pelo menos uma conta no D1. A configuração inicial foi concluída; volte à tela de login e tente entrar com usuário e senha cadastrados.

Nunca compartilhe o valor de `BOOTSTRAP_SECRET` ou a senha.

## 2. Validar os campos

- Usuário: 3 a 40 caracteres; letras sem acento, números, ponto, `_` ou `-`.
- Senha: pelo menos 12 caracteres.
- Segredo inicial: deve ser idêntico ao Secret `BOOTSTRAP_SECRET`, incluindo maiúsculas/minúsculas e símbolos.

## 3. Atualizar pelo GitHub (sem CMD)

Se seu repositório já contém a versão anterior, substitua estes dois arquivos no GitHub usando **Add file → Upload files** (ou abra o arquivo e use o lápis para substituir seu conteúdo):

- `src/index.js`
- `public/app.js`

Também envie o README atualizado se desejar. Faça commit na branch conectada à Cloudflare e aguarde o novo deploy terminar. Não é necessário apagar nem recriar o D1 e não execute novamente a migration inicial.

## 4. Verificar o log

Na Cloudflare, abra **Workers & Pages → seu Worker → Logs / Observability → Logs**. Envie uma tentativa após publicar a versão 0.1.2. Procure por `hylex-initial-setup`.

Os eventos não incluem senha nem valor do segredo. Exemplos:

- `rejected_secret_not_configured`: secret ausente no ambiente publicado.
- `rejected_invalid_secret`: valor digitado não corresponde ao secret.
- `rejected_invalid_username`: nome fora do formato permitido.
- `rejected_short_password`: senha inferior a 12 caracteres.
- `rejected_already_initialized`: já existe usuário.
- `created_successfully`: conta Mestre criada.

Se a tela mostrar erro mesmo com `bootstrapConfigured: true`, copie somente a mensagem de erro que aparece na página e, se houver, o status/JSON de `/api/status`. Não envie senha nem secret.
