# Hylex Verse RPG Manager — v0.1.7

Atualização do painel de jogadores e personagens para Cloudflare Workers + D1.

## O que mudou

- A conta Mestre também é tratada como participante do RPG: pode possuir seu personagem de Cena e seu personagem de Card sem perder as permissões administrativas.
- A conta Mestre aparece em **Encontrar jogadores**, no cadastro de cards, na administração de carteiras e na Arena.
- O diretório ganhou um quadro **Seu espaço de jogador**, mostrando os dois personagens da própria conta Mestre e atalhos para administrá-los.
- Cada pessoa aparece com nome, papel, estado, personagem de Cena, card ativo e botão **Editar Perfil** para o Mestre.
- O editor de participante foi organizado em três abas: **Conta**, **Personagem de Cena** e **Personagem de Card**.
- A aba Conta permite editar nome de exibição, nome de usuário, WhatsApp, visibilidade do contato e estado da conta. O papel administrativo não é alterado por essa tela.
- A aba Cena permite criar/renomear o personagem, editar raça, classe, imagem, estado, história, atributos e barras; adicionar/remover habilidades e itens; e somar/diminuir pontos rapidamente.
- A aba Card permite adicionar/remover cards da coleção, escolher o card ativo, renomear o personagem, cadastrar/retirar atributos personalizados, somar/diminuir atributos numéricos e adicionar/remover habilidades e itens personalizados.
- A Arena inclui o Mestre em temporadas existentes caso sua conta ainda não estivesse na lista semanal e mostra o nome personalizado do card ativo.
- A contagem de participantes ativos inclui a conta Mestre.
- Corrigido o editor de Cena para preservar o estado existente do personagem quando o campo não for enviado.
- A verificação de integridade do D1 passou a conferir mais tabelas essenciais e a coluna `card_ownership.custom_name`.

## Atualização de uma instalação v0.1.6

1. No Cloudflare → D1 → banco do Hylex Verse → Console, execute **uma vez** o arquivo `migrations/0005_card_character_editor.sql`.
2. No GitHub, substitua `src/index.js`, `public/app.js`, `public/styles.css` e `public/index.html` pelos arquivos desta versão.
3. No GitHub, adicione `migrations/0005_card_character_editor.sql` ao repositório, caso ainda não exista.
4. Faça Commit changes e aguarde o Cloudflare Workers Builds publicar a versão.
5. Abra o site e acesse **Encontrar jogadores**. A conta Mestre aparecerá no topo e também no diretório.

**Não substitua `wrangler.toml`.** Preserve o `database_id`, o nome do Worker, as bindings e os Secrets já configurados.

**Não execute novamente as migrations 0001, 0002, 0003 ou 0004.** A migration 0005 só deve ser executada uma vez. Se o Console informar que `custom_name` já existe, ou se as três tabelas `card_character_*` já estiverem criadas, não a execute outra vez.

## Segurança e escopo

- A conta Mestre continua com papel `master`; não é necessário criar uma segunda conta comum para poder jogar.
- O Mestre continua com os privilégios administrativos e também tem os dados pessoais de jogador associados ao mesmo `users.id`.
- Os dados de Cena e Card continuam separados.
- Toda alteração administrativa de ficha, card, habilidade ou inventário é registrada na auditoria.
- Não houve publicação na conta Cloudflare do usuário nesta entrega. A publicação é feita pelo GitHub/Cloudflare após o Commit.

## Validações realizadas

- `node --check` em `src/index.js` e `public/app.js`.
- Migrações 0001–0005 executadas em SQLite temporário.
- Testes de consulta simulando diretório com conta Mestre, ficha de Cena, card ativo e campos personalizados.
- A implantação real, permissões reais do D1 e funcionamento visual no navegador ainda precisam ser confirmados no ambiente do usuário.
