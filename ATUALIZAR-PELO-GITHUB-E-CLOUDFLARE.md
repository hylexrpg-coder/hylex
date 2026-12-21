# Atualizar o Hylex Verse para v0.1.7 (somente navegador)

## Antes de começar

Esta instrução parte de uma instalação v0.1.6 funcionando, com o Worker `hylex` e o D1 já vinculados.

Não é necessário CMD, PowerShell ou ferramenta local.

## Etapa 1 — Atualizar o banco D1

1. Abra o painel da Cloudflare.
2. Entre em **Storage & Databases → D1 SQL Database**.
3. Abra o banco usado pelo Hylex Verse.
4. Clique em **Console**.
5. Abra no ZIP o arquivo `migrations/0005_card_character_editor.sql` (ou o arquivo individual no GitHub, depois de adicioná-lo) e copie todo o conteúdo.
6. Cole no Console e clique em **Execute**.

O SQL adiciona `custom_name` à tabela `card_ownership` e cria as tabelas `card_character_attributes`, `card_character_abilities` e `card_character_items`.

A migration deve ser executada uma única vez. Não repita se já tiver sido aplicada.

## Etapa 2 — Atualizar os arquivos no GitHub

No repositório, abra cada arquivo abaixo, clique no lápis (Edit), substitua todo o conteúdo pelo arquivo de mesmo caminho desta versão e clique em **Commit changes**:

- `src/index.js`
- `public/app.js`
- `public/styles.css`
- `public/index.html`

Depois, adicione o arquivo novo:

- `migrations/0005_card_character_editor.sql`

Se o arquivo migration já estiver no repositório, não precisa adicioná-lo de novo.

## Etapa 3 — Publicação

O commit deverá disparar o Cloudflare Workers Builds automaticamente. Abra o build mais recente e confirme se terminou em sucesso.

Depois atualize o site no navegador com `Ctrl + F5` para evitar arquivos antigos em cache.

## Etapa 4 — Testes no site

1. Entre como Mestre.
2. Abra **Encontrar jogadores**.
3. Confirme que aparece o quadro **Seu espaço de jogador** com os campos Personagem de Cena e Personagem de Card.
4. Confirme que sua conta aparece no diretório marcada com **VOCÊ** e **MESTRE · JOGADOR**.
5. Clique em **Gerenciar meu perfil e personagens**.
6. Teste as abas Conta, Personagem de Cena e Personagem de Card.
7. Para testar a ficha de outro jogador, abra o diretório e clique em **Editar Perfil** na linha dele.

## Importante

- **Não altere nem substitua `wrangler.toml`.** O arquivo da sua instalação contém o ID real do D1 e as configurações do seu Worker.
- Não execute novamente as migrations 0001, 0002, 0003 ou 0004.
- A migration 0005 deve ser executada uma única vez.
- Se o site informar schema incompleto, confira `/api/status` e o estado da migration antes de tentar novamente.
- O código não foi publicado na sua conta Cloudflare por esta atualização; o deploy ocorre após o commit no seu GitHub.
