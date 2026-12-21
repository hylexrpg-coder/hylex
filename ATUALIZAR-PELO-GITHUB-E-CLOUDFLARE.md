# Atualizar Hylex Verse para v0.2.2 — GitHub + Cloudflare pelo navegador

Esta versão adiciona preferências de aparência, fotos/capas de conta e personagem, correções na navegação e uma otimização de consultas. Não use CMD ou PowerShell.

## 1. Antes de atualizar

1. Faça backup do banco D1 usado pelo Hylex Verse.
2. Confirme que o projeto instalado é a linha v0.2.1 e que as migrations 0001–0009 foram aplicadas.
3. Abra o endpoint `/api/status` da instalação atual. Resolva tabelas pendentes já reportadas (incluindo `recipes`, `recipe_ingredients` e `unlocked_recipes`, se ainda aparecerem) antes de prosseguir.

Não reaplique migrations antigas. A tela nova de diagnóstico também gera SQL quando reconhece tabelas ou colunas ausentes.

## 2. Aplicar a migration 0010

No painel Cloudflare:
1. Abra **Storage & Databases → D1 SQL Database**.
2. Escolha o banco usado pelo Hylex Verse.
3. Abra **Console**.
4. No GitHub, abra `migrations/0010_preferences_profile_covers.sql`, clique em **Raw** e copie o conteúdo inteiro.
5. Cole no Console do D1 e execute uma única vez.

A migration adiciona `avatar_url` e `cover_url` à tabela `users`, `cover_image_url` à tabela `scene_characters` e cria `user_preferences`.

Não execute essa migration novamente se as colunas/tabela já existirem. Se o comando acusar que uma coluna já existe, pare e confira `/api/status` antes de executar qualquer outra coisa.

## 3. Atualizar os arquivos no GitHub

Substitua o conteúdo do projeto pelos arquivos desta versão. O pacote inclui `src/`, `public/`, `migrations/`, documentação e arquivos auxiliares.

**Preserve o `wrangler.toml` que já está no seu repositório.** Ele contém o `database_id` específico do seu D1. Não substitua também os secrets configurados no painel Cloudflare.

Confira que o bloco R2 continua configurado no `wrangler.toml`:

```toml
[[r2_buckets]]
binding = "MEDIA"
bucket_name = "hylex"
```

Se esse bloco já existir e estiver correto, não o duplique.

Faça commit na branch conectada à Cloudflare e confira o deploy em **Workers & Pages → Deployments**.

## 4. Conferir após publicar

Abra `/api/status` no endereço do Worker e confira:
- `schemaReady: true`;
- `missingTables: []`;
- `missingColumns: []`;
- `mediaConfigured: true`.

Se `mediaConfigured` for `false`, confira o binding `MEDIA` em **Workers & Pages → Settings → Bindings** e confirme que aponta para o bucket `hylex`.

## 5. Testar as mudanças

- Minimize a barra lateral e confira se todos os ícones permanecem visíveis; quando necessário, role a própria faixa.
- Troque entre páginas dentro de Cena e dentro de Card.
- Abra **Configurações** e teste temas, cor personalizada, zoom e salvamento; atualize a página para confirmar que as preferências continuam aplicadas.
- Em **Meu perfil**, envie foto e capa da conta.
- Em **Personagem de Cena → Configurar privacidade do perfil**, envie a capa do personagem.
- Como Mestre, abra **Encontrar jogadores → Editar Perfil** e confira se consegue administrar foto/capa da conta e capa do personagem.
- Confira se fotos privadas de personagens não ficam visíveis para outros jogadores.

## Importante
- Não recrie o bucket `hylex`.
- Não torne o bucket público para carregar imagens.
- Não coloque chaves S3 no frontend.
- Preserve o `wrangler.toml`, o `database_id` do D1 e os secrets já configurados.
- A migration 0010 deve ser aplicada uma única vez.
- Este pacote não realiza o deploy na sua conta Cloudflare; a publicação deve ser feita pelo fluxo GitHub/Cloudflare já conectado.
