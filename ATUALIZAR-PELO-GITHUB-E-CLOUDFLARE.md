# Hylex Verse v0.1.5 — Atualização pelo navegador

Esta atualização acrescenta ícones SVG embutidos, barra lateral recolhível, scrollbar fina que aparece ao passar o mouse, atalhos de perfil e criação de contas com senha provisória de primeiro acesso.

## 1. Antes de publicar: aplicar uma migration no D1

No painel Cloudflare, abra **Storage & Databases → D1 → seu banco do Hylex Verse → Console**.

Execute este SQL **uma única vez**:

```sql
ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0,1));
ALTER TABLE users ADD COLUMN temporary_password_used INTEGER NOT NULL DEFAULT 0 CHECK (temporary_password_used IN (0,1));
```

A migration adiciona duas colunas às contas existentes. Todas as contas que já existem recebem automaticamente `0`, então a conta do Mestre e jogadores atuais continuam entrando normalmente.

É normal o Console mostrar **No data returned** após o `ALTER TABLE`; confirme executando:

```sql
SELECT username, must_change_password, temporary_password_used FROM users ORDER BY created_at;
```

Não execute o `ALTER TABLE` novamente. Se o Console disser que a coluna já existe, a migration já foi aplicada.

## 2. Substituir arquivos no GitHub

No repositório, substitua o conteúdo destes arquivos:

- `src/index.js`
- `public/app.js`
- `public/styles.css`
- `public/index.html`

Adicione este novo arquivo:

- `migrations/0002_temporary_passwords.sql`

Faça Commit changes. A Cloudflare deve iniciar o deploy automaticamente.

**Não substitua `wrangler.toml`** e não altere seu `database_id`. Não execute novamente `migrations/0001_initial.sql`.

## 3. Como funciona a senha provisória

1. Mestre abre **Encontrar jogadores → Cadastrar jogador**.
2. Informa nome de usuário e nome de exibição.
3. O servidor cria uma senha aleatória forte e armazena somente o hash.
4. A senha provisória é exibida uma única vez no painel do Mestre, com botão para copiar.
5. O Mestre entrega usuário e senha ao jogador por um canal privado.
6. No primeiro login, o jogador é levado obrigatoriamente à tela de criação de senha pessoal.
7. O uso da senha provisória é consumido no primeiro login; ela não autentica uma segunda vez. Depois de salvar a nova senha, as outras sessões da conta são invalidadas.

A senha provisória é devolvida somente na resposta de criação ou reemissão. Copie-a e entregue-a com segurança antes de fechar o aviso. Se o jogador sair ou perder a sessão antes de criar a senha pessoal, o Mestre pode clicar em **Nova senha** na linha do jogador para invalidar a anterior e gerar outra.

## 4. Outras melhorias visuais

- Ícones vetoriais SVG embutidos no próprio `public/app.js`; não precisa baixar ou instalar biblioteca de ícones.
- Barra lateral pode ser recolhida no botão no topo, em telas desktop. A preferência fica salva naquele navegador.
- Em celular, o botão de menu abre a barra lateral.
- Scrollbars são personalizadas, finas e discretas; ficam visíveis ao passar o mouse sobre a área rolável.
- Perfil pode ser aberto pelo item **Meu perfil** da barra lateral ou pelo atalho ao lado do avatar no topo.
- A tela de perfil mostra conta, função, data de entrada, personagem Cena, card ativo e dados de contato.

## 5. Verificação

Depois do deploy:

- Abra `https://SEU-WORKER.workers.dev/api/status`.
- Confirme `schemaReady: true` e `missingColumns: []`.
- Entre com a conta de Mestre existente.
- Abra Encontrar jogadores e crie uma conta de teste.
- Copie a senha provisória exibida.
- Teste o primeiro login em uma janela anônima ou outro navegador.
- Confirme que aparece a tela de criação de senha pessoal e que a senha provisória não funciona mais depois da troca.

## Arquivos preservados

Esta atualização não muda o `wrangler.toml`, o `database_id`, os Secrets, nem a migration inicial. A conta de Mestre existente permanece com `must_change_password = 0`.
