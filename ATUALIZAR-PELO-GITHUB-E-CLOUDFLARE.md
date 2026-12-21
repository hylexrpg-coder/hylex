# Atualizar Hylex Verse para v0.1.6 — somente pelo navegador

Estas instruções são para a instalação já existente no GitHub + Cloudflare Workers + D1. Não é necessário usar CMD ou PowerShell.

## 1. Aplicar as migrations novas no D1

No painel da Cloudflare, abra **Storage & Databases → D1 SQL Database → banco do Hylex Verse → Console**.

Execute cada migration abaixo uma única vez, na ordem:

1. Abra `migrations/0003_scene_character_abilities.sql` no GitHub, copie todo o conteúdo, cole no Console D1 e clique em **Execute**.
2. Abra `migrations/0004_auth_login_rate_limit.sql` no GitHub, copie todo o conteúdo, cole no Console D1 e clique em **Execute**.

As duas migrations usam `CREATE TABLE IF NOT EXISTS` e `CREATE INDEX IF NOT EXISTS`. É normal o Console mostrar **No data returned** depois de comandos `CREATE TABLE` ou `CREATE INDEX`.

Para confirmar que as duas tabelas existem, execute:

```sql
SELECT name
FROM sqlite_master
WHERE type = 'table'
  AND name IN ('scene_character_abilities', 'auth_login_attempts')
ORDER BY name;
```

O resultado deve conter as duas tabelas.

**Não execute novamente `0001_initial.sql` nem `0002_temporary_passwords.sql`.** As tabelas e colunas anteriores já fazem parte da instalação atual.

## 2. Atualizar os arquivos pelo GitHub

No repositório, abra cada arquivo abaixo, clique no lápis de edição, substitua todo o conteúdo pela versão correspondente deste pacote e faça **Commit changes**:

- `src/index.js`
- `public/app.js`
- `public/styles.css`
- `public/index.html`

Adicione também estes novos arquivos, caso ainda não estejam no repositório:

- `migrations/0003_scene_character_abilities.sql`
- `migrations/0004_auth_login_rate_limit.sql`

Se já existirem, confira se o conteúdo é igual ao deste pacote.

A Cloudflare deverá iniciar uma nova publicação automaticamente após o commit.

**Muito importante:** não substitua nem edite `wrangler.toml`. Preserve o `database_id`, o nome do Worker e os Secrets/Bindings que já estão funcionando.

## 3. Senha provisória simples

Ao cadastrar um jogador, o Mestre informa um nome-base opcional do personagem. O Worker gera uma senha no formato:

`NomeDoPersonagem` + três dígitos aleatórios.

Exemplo de formato: `Gojo384`.

- A senha inicial não exige símbolos nem mistura de maiúsculas e minúsculas além do próprio nome-base.
- O banco armazena somente o hash da senha.
- O Worker mostra a senha uma única vez ao Mestre, com botão para copiar.
- Entregue usuário e senha ao jogador por um canal privado.
- A senha provisória só pode autenticar uma vez.
- No primeiro login, o jogador é obrigado a criar sua senha pessoal antes de navegar pelo site.
- Depois disso, o jogador poderá alterar o próprio nome de usuário em **Meu Perfil**.
- Se a senha for perdida antes da troca, o Mestre pode usar **Nova senha** na linha do jogador. Isso invalida a senha e sessões anteriores e cria outra.

A senha pessoal escolhida pelo jogador continua exigindo pelo menos 12 caracteres. A simplificação vale apenas para a credencial temporária de primeiro acesso.

Para proteger a senha provisória simples, esta versão limita tentativas inválidas por nome de usuário e por endereço IP. Ao atingir o limite, o login pede para aguardar 15 minutos. A migration `0004` cria a tabela de controle; os identificadores usados nessa tabela são armazenados com hash, não como username/IP em texto puro.

## 4. Navegação, cabeçalho e perfil

- O seletor **Card | Cena** fica no cabeçalho ao lado do avatar. Ao alternar, a navegação lateral troca os módulos da modalidade.
- O avatar circular do perfil fica no cabeçalho superior fixo e abre **Meu Perfil**.
- O botão de minimizar transforma a lateral em uma faixa fina de ícones navegáveis. Os nomes aparecem como dicas ao passar o mouse.
- O botão de fechar oculta completamente a lateral e também remove a faixa de ícones. O botão do cabeçalho reabre a lateral; se ela estava minimizada, volta minimizada.
- No celular, o menu continua funcionando como painel lateral.
- Os ícones são SVG embutidos em `public/app.js`. Não precisa baixar fontes, instalar bibliotecas ou adicionar dependências.

## 5. Ficha, inventário e ferramentas do Mestre

Em **Cena → Personagem e ficha**, cada personagem exibido tem um botão **Copiar FP + Inventário**. Ele copia os dados do personagem correspondente, atributos, barras, habilidades e todos os itens registrados no inventário daquele personagem.

As **Ferramentas do Mestre** permitem:
- Somar ou subtrair pontos dos atributos e barras.
- Adicionar habilidades com nome, categoria e descrição.
- Abrir o inventário com o personagem já selecionado para adicionar itens.

As alterações são validadas no Worker e registradas na auditoria.

## 6. Extrato bancário

Em **Cena → Banco e extrato** e **Card → Banco e extrato**, o jogador visualiza as movimentações da própria conta. O Mestre pode selecionar uma conta e consultar o extrato dela. Cada linha registra data, motivo, valor, saldo após movimentação e responsável pelo lançamento.

## 7. Conferir a publicação

Depois que a Cloudflare indicar que o deployment foi concluído:

1. Abra o site e atualize a página.
2. Confirme que a tela de atualização do D1 não aparece mais e que `/api/status` retorna `schemaReady: true` e `missingTables: []`.
3. Teste alternar **Card | Cena**.
4. Teste minimizar, navegar por um ícone e depois fechar/reabrir a barra lateral.
5. Abra Meu Perfil pelo avatar circular e altere o nome de usuário de uma conta de teste.
6. Entre em Cena e teste **Copiar FP + Inventário** em um personagem com habilidades e itens.
7. Como Mestre, teste um ajuste pequeno em um personagem de teste, adicione uma habilidade e abra o inventário pelo atalho para conferir se o personagem já está selecionado.
8. Abra cada banco e confira o extrato.
9. Cadastre uma conta de teste, copie a senha provisória, faça login em uma janela anônima e confirme a troca obrigatória da senha.
10. Faça tentativas inválidas em uma conta de teste até receber a mensagem de limite. Não faça isso na conta principal.

A verificação local de sintaxe e o teste das migrations foram feitos nesta entrega, mas a publicação e os testes reais precisam ser confirmados no seu Worker.

## Arquivos/configurações preservados

Esta atualização não muda `wrangler.toml`, `database_id`, `BOOTSTRAP_SECRET`, `CONTACT_ENCRYPTION_KEY`, as demais variáveis nem os bindings do Worker.
