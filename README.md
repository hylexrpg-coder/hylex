# Hylex Verse — RPG Manager (v0.1.2)

Plataforma web do Hylex Verse, dividida em **Cena** e **Card**, com conta central de jogador. Esta edição foi preparada para configuração e publicação pelo navegador, usando os sites do GitHub e da Cloudflare. **Não é necessário usar CMD, PowerShell ou terminal no computador.**

## O que está no projeto

- `src/index.js` — backend/API no Cloudflare Worker.
- `public/` — interface web.
- `migrations/0001_initial.sql` — estrutura inicial do banco D1.
- `wrangler.toml` — configuração do Worker, assets e binding D1.
- `package.json` — fixa a versão do Wrangler usada pela publicação automática.

## Funcionalidades incluídas nesta versão

### Central
- Configuração inicial da primeira conta Mestre.
- Login e logout com sessão em cookie HttpOnly.
- Senhas com PBKDF2-SHA-256.
- Perfil central e WhatsApp armazenado criptografado.
- Diretório de jogadores com busca e contato condicionado à autorização.
- Criação administrativa de contas de jogador.
- Link configurável para a Academia.

### Cena
- Um personagem de Cena por jogador.
- Ficha com HP 100, atributos comuns em 10 e Vigor em 100.
- Barras de fome, sede e sono em 100.
- Edição administrativa de atributos e barras.
- Banco independente, extrato e movimentações administrativas.
- Inventário por personagem e concessão de itens pelo Mestre.
- Receitas, desbloqueio e crafting com validação de ingredientes/ferramentas.
- Bosses e monstros com ficha, habilidades, resistências, fraquezas e drops possíveis.
- Missões, objetivos, requisitos e participantes.
- Pets com vínculo explícito, capacidades e restrições.
- Cenas, participantes, rodadas e d100 informado manualmente.
- Prévia matemática de regras sem alterar a ficha automaticamente.
- Observações confidenciais e desbloqueio manual de atributos especiais pelo Mestre.

### Card
- Catálogo de personagens da ficção.
- Registro de cards adquiridos e seleção do card ativo.
- Ficha, capacidades e requisitos por card.
- Requisitos vinculados a páginas de regras ou links.
- Banco independente de Cena, com extrato e movimentações administrativas.
- Times, eventos, calendário e inscrições.
- Arena com ordem aleatória gerada no backend no início de cada semana e histórico de temporadas.
- Área Arcade reservada a desafios recreativos sem apostas e sem movimentar os bancos do RPG.

### Administração
- Painel de auditoria.
- Papéis `master` e `player`.
- Rotas administrativas protegidas no backend.
- Estrutura SQL versionada.

## PUBLICAÇÃO PELO NAVEGADOR — SEM TERMINAL

### Etapa 1 — Criar o repositório no GitHub

1. Entre no GitHub pelo navegador.
2. Clique em **New repository**.
3. Dê o nome `hylex-verse`.
4. Recomendo deixar o repositório **Private** enquanto estiver configurando e testando.
5. Crie o repositório sem adicionar README, licença ou `.gitignore` (o projeto já tem seus próprios arquivos).

### Etapa 2 — Enviar os arquivos pelo site do GitHub

1. Baixe o ZIP do projeto e extraia pelo explorador de arquivos do computador.
2. Abra o repositório recém-criado no GitHub.
3. Clique em **Add file → Upload files**.
4. Arraste os arquivos e pastas que estão dentro da pasta `hylex-verse-app` para a página do GitHub. Envie o conteúdo da pasta, não o ZIP fechado.
5. Confirme que `wrangler.toml`, `package.json`, `src/`, `public/` e `migrations/` aparecem na raiz do repositório.
6. Em **Commit changes**, escreva `Adicionar projeto inicial Hylex Verse` e confirme.

O GitHub permite enviar arquivos pelo navegador, incluindo arrastar e soltar arquivos/pastas. O limite informado na documentação é de até 100 arquivos por envio e 25 MiB por arquivo: https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository

### Etapa 3 — Criar o banco D1 no painel Cloudflare

1. Entre em https://dash.cloudflare.com/.
2. Abra **Storage & databases → D1 SQL Database** (o nome do menu pode aparecer como **D1**).
3. Clique em **Create database**.
4. Use o nome `hylex-verse` e crie o banco.
5. Abra o banco criado e copie o **Database ID** exibido na página de informações.

Documentação oficial: https://developers.cloudflare.com/d1/get-started/

### Etapa 4 — Preparar o SQL pelo painel D1

1. Dentro do banco `hylex-verse`, abra a área **Console** ou **SQL Console**.
2. No GitHub, abra `migrations/0001_initial.sql`.
3. Clique em **Raw** e copie todo o conteúdo SQL.
4. Volte ao SQL Console do D1, cole o conteúdo e execute.
5. Confira se as tabelas foram criadas. A consulta `SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;` pode ser usada no próprio console para listar as tabelas.

Execute a migration inicial apenas uma vez no banco novo. Não execute novamente sobre o banco em uso.

A documentação do D1 confirma que as instruções SQL podem ser executadas pelo Console do painel: https://developers.cloudflare.com/d1/sql-api/sql-statements/

### Etapa 5 — Ajustar o arquivo `wrangler.toml` diretamente no GitHub

1. No repositório, abra `wrangler.toml`.
2. Clique no lápis **Edit this file**.
3. Localize `database_id = "REPLACE_WITH_YOUR_D1_DATABASE_ID"`.
4. Substitua o texto entre aspas pelo Database ID copiado do D1. Não apague as aspas.
5. Localize `ACADEMY_URL = "https://SEU-LINK-DA-ACADEMIA"` e substitua pelo link real da Academia. Se ainda não tiver o link, deixe o endereço provisório e altere depois.
6. Clique em **Commit changes**.

Não altere `binding = "DB"`, `database_name = "hylex-verse"` ou `name = "hylex-verse"` sem atualizar também a configuração correspondente.

### Etapa 6 — Conectar GitHub e Cloudflare Workers

1. No painel Cloudflare, abra **Workers & Pages**.
2. Clique em **Create application**.
3. Escolha a opção para importar/conectar um repositório GitHub.
4. Autorize o aplicativo Cloudflare Workers & Pages no GitHub. Se aparecer escolha de repositórios, permita acesso ao repositório `hylex-verse`.
5. Selecione o repositório `hylex-verse` e a branch `main`.
6. Configure a raiz do projeto como `/` ou deixe o campo Root directory vazio.
7. Deixe **Build command** vazio (o projeto não exige compilação de frontend).
8. Use `npx wrangler deploy` como **Deploy command**.
9. Confirme **Save and Deploy**.

A Cloudflare executará a publicação nos próprios servidores sempre que houver um novo commit na branch conectada. Isso não exige que você abra um terminal no computador. A configuração de Git integration e builds está documentada em: https://developers.cloudflare.com/workers/ci-cd/builds/

O nome do Worker precisa corresponder a `name = "hylex-verse"` no `wrangler.toml`.

### Etapa 7 — Cadastrar segredos no painel Cloudflare

Após o primeiro deploy:

1. Abra **Workers & Pages → hylex-verse → Settings**.
2. Em **Variables and Secrets**, clique em **Add**.
3. Escolha o tipo **Secret**.
4. Crie os dois segredos abaixo:

| Nome | Valor |
|---|---|
| `BOOTSTRAP_SECRET` | Uma senha aleatória e exclusiva, com pelo menos 32 caracteres. Será usada uma vez para criar a primeira conta Mestre. |
| `CONTACT_ENCRYPTION_KEY` | Outra senha aleatória, diferente da primeira, com pelo menos 32 caracteres. Protege os números de WhatsApp gravados no banco. |

Use o gerador de senhas do seu gerenciador de senhas para criar valores aleatórios longos. Guarde-os em local seguro. Não os coloque no GitHub, em arquivos do projeto ou em mensagens públicas. Não compartilhe esses valores.

A chave de criptografia é derivada no Worker usando SHA-256 e AES-GCM; por isso, nesta edição não é necessário converter a chave para Base64 nem usar terminal.

Documentação oficial: https://developers.cloudflare.com/workers/configuration/secrets/

5. Salve e clique em **Deploy** se o painel solicitar.

### Etapa 8 — Criar a conta Mestre

1. Abra o endereço `workers.dev` que a Cloudflare mostrar para o Worker.
2. A tela inicial deverá exibir **Configuração inicial do universo**.
3. Informe o valor secreto de `BOOTSTRAP_SECRET` que você cadastrou no painel.
4. Crie nome de usuário e senha da conta Mestre.
5. Entre no painel.
6. Cadastre os jogadores pelo módulo **Encontrar jogadores**.

O cadastro inicial do Mestre só fica disponível enquanto ainda não existir usuário no banco.

## Como atualizar o site depois

Quando houver uma atualização de código, use apenas o navegador:

1. Abra o arquivo no GitHub.
2. Clique no lápis para editar ou use **Add file → Upload files** para enviar arquivos substitutos.
3. Faça **Commit changes** na branch conectada.
4. A Cloudflare iniciará automaticamente uma nova publicação.
5. Confira o resultado em **Workers & Pages → hylex-verse → Deployments**.

Se uma futura versão adicionar ou alterar tabelas, siga as instruções de migration daquela versão no D1 Console antes de usar as novas funcionalidades. Não reaplique `0001_initial.sql` em um banco já inicializado.

## O que ainda precisa ser expandido antes do uso completo

Este é um MVP funcional e extensível, não a implementação final de todas as regras do RPG. Antes de usar em produção, expandir e testar especialmente:

1. Editor completo de fichas de Card e versões de fichas.
2. Ferramentas administrativas de consumo, perda e ajuste de inventário.
3. Registro de batalhas, participantes e drops efetivamente concedidos.
4. Efeitos ativos, ferimentos e aplicação automática de todas as consequências de sobrevivência.
5. Histórico individual de personagem com filtros e exportação.
6. Fluxo visual completo de prévia e confirmação de alterações de rodadas.
7. Efeitos automáticos de atributos especiais já desbloqueados.
8. Gestão completa de equipes e eventos.
9. Notificações e recuperação/troca de senha.
10. Testes automatizados de regras, autenticação, permissões e transações.
11. Rotina de backup e política de retenção de dados.

## Segurança e cuidados

- Mantenha o repositório privado durante a configuração.
- Nunca publique segredos, senhas, tokens ou números de WhatsApp.
- Configure backup do D1 antes do uso real.
- Restrinja acesso aos dados pessoais.
- O projeto não envia mensagens de WhatsApp automaticamente; permite apenas contato conforme autorização.
- O Arcade não contém apostas nem movimenta os bancos do RPG.
- A prévia de regras não decide consequências narrativas nem atualiza fichas sem confirmação do Mestre.

## Rotas principais da API

| Método | Rota | Acesso |
|---|---|---|
| POST | `/api/setup` | Primeiro setup com segredo |
| POST | `/api/auth/login` | Público |
| POST | `/api/auth/logout` | Autenticado |
| GET | `/api/me` | Autenticado |
| GET/PUT | `/api/characters` | Jogador / Mestre |
| GET | `/api/wallets` | Autenticado |
| GET | `/api/scenes` | Autenticado |
| POST | `/api/scenes/:id/rounds` | Mestre |
| POST | `/api/engine/preview` | Mestre |
| GET/POST | `/api/cards` | Autenticado / Mestre |
| POST | `/api/crafting` | Jogador / Mestre |
| GET/POST | `/api/creatures` | Autenticado / Mestre |
| GET/POST | `/api/missions` | Autenticado / Mestre |
| GET/POST | `/api/pets` | Autenticado / Mestre |
| GET/POST | `/api/rules` | Autenticado / Mestre |
| GET/POST | `/api/teams` | Autenticado / Mestre |
| GET/POST | `/api/events` | Autenticado / Mestre |
| GET | `/api/arena` | Autenticado |
| GET | `/api/admin/audit` | Mestre |


## Diagnóstico do primeiro cadastro (v0.1.2)

A rota `GET /api/status` informa `bootstrapConfigured: true/false`, sem revelar o segredo. Se aparecer `false`, cadastre `BOOTSTRAP_SECRET` em **Workers & Pages → seu Worker → Settings → Variables and Secrets → Add → Secret**, salve e publique a configuração. Na tela inicial, o formulário também mostra esse estado.

As tentativas de configuração inicial agora geram eventos no log com o componente `hylex-initial-setup`, sem registrar o valor do segredo ou a senha. Erros esperados também são mostrados na própria tela. A criação inicial do usuário Mestre, as duas carteiras e o registro de auditoria é feita em uma operação D1 em lote para evitar cadastro parcial.
