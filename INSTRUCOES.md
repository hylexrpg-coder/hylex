# Hylex Verse — Hotfix v0.1.4

## Causa corrigida

O cadastro do administrador falhava dentro de `hashPassword()` porque o código solicitava PBKDF2-SHA-256 com 210.000 iterações. O runtime de produção do Cloudflare Workers rejeita valores acima de 100.000.

## O que foi alterado

- Define `PASSWORD_ITERATIONS = 100_000`, dentro do limite documentado do Workers.
- Usa a mesma constante ao gerar novos hashes.
- `verifyPassword()` rejeita parâmetros malformados ou acima do limite, evitando outro erro 500 ao verificar hashes inválidos.
- Mantém salt aleatório de 16 bytes, PBKDF2-SHA-256, saída de 256 bits e comparação em tempo constante.

## Como aplicar pelo site do GitHub

1. Abra o repositório do Hylex Verse.
2. Abra `src/index.js`.
3. Clique no lápis (Edit this file).
4. Substitua o conteúdo inteiro pelo arquivo `src/index.js` deste pacote.
5. Clique em **Commit changes**.
6. Aguarde o Cloudflare Worker publicar a nova versão.
7. Abra `/api/status` e confirme `initialized: false`, `schemaReady: true` e `bootstrapConfigured: true`.
8. Tente criar o administrador novamente.

Não altere `wrangler.toml`, `database_id`, migrations nem Secrets para aplicar este hotfix.

## Segurança e compatibilidade

O código usa o máximo de iterações aceito pelo runtime atual do Cloudflare Workers. Esse limite é uma restrição da plataforma e não deve ser aumentado sem uma estratégia de autenticação compatível. A aplicação mantém salt individual por senha e comparação de hash em tempo constante. Como a conta inicial ainda não foi criada (`initialized: false`), não há hashes de usuários criados pelo fluxo de cadastro que precisem de migração.
