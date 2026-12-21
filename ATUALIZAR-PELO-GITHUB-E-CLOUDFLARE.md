# Atualizar Hylex Verse para v0.2.1 — GitHub + Cloudflare pelo navegador

Esta atualização inclui o conjunto de migrations 0001 a 0009, mas você NÃO deve executar todas de novo. A sequência instalada depende da versão que já está no seu D1. O bucket R2 existente tem nome `hylex`. Não use CMD ou PowerShell.

## 1. Conferir e aplicar migrations que ainda faltam

No painel Cloudflare:
1. Abra **Storage & Databases → D1 SQL Database**.
2. Selecione o banco D1 usado pelo Hylex Verse.
3. Abra **Console**.
4. Consulte o histórico de migrations, se estiver disponível, ou confira se as colunas/tabelas criadas pelas migrations 0007 e 0008 já existem.
5. A instalação v0.1.8 normalmente já tem as migrations 0001 a 0006. Se esse for o seu caso, execute nesta ordem, uma por vez: `0007_profiles_r2_card_economy.sql`, `0008_subrace_gallery_images.sql` e `0009_progressive_world_knowledge.sql`.
6. Se você já aplicou 0007 e 0008 na atualização anterior v0.2.0, execute somente `0009_progressive_world_knowledge.sql`.
7. Se alguma coluna/tabela acusar que já existe, PARE e não repita a migration. Confira o estado do banco antes de continuar.

`No data returned` é normal em comandos `ALTER TABLE`, `CREATE TABLE` e `UPDATE`. Cada migration deve ser executada uma única vez. Nunca reaplique 0001–0006.

A migration organiza a descoberta gradual de informações de perfis privados:
- aproximadamente 30 dias: nome e raça;
- aproximadamente 60 dias: sub-raça, idade aproximada e aparência;
- aproximadamente 90 dias: fama, estilo de luta e imagem;
- mudanças posteriores em informações ocultas levam cerca de 30 dias para se espalhar.

Perfis públicos continuam visíveis conforme as opções de privacidade. O proprietário e o Mestre continuam vendo a ficha completa.

## 2. Vincular o bucket R2 existente

O bucket não precisa ser recriado. O nome correto é **`hylex`**.

O endereço que você enviou é o endpoint compatível com S3, e não uma URL pública de imagem. Não ative `r2.dev` só para o Hylex Verse funcionar. O Worker utiliza o binding nativo de R2 e mantém o bucket privado.

### Configurar no GitHub (recomendado para Workers Builds)

1. No GitHub, abra seu `wrangler.toml`.
2. Clique no lápis **Edit**.
3. Preserve o conteúdo existente, especialmente `name`, `main`, o bloco `[[d1_databases]]` e o `database_id` real.
4. Acrescente ao FINAL do arquivo:

```toml
[[r2_buckets]]
binding = "MEDIA"
bucket_name = "hylex"
```

5. Clique em **Commit changes**.

O nome do binding precisa ser exatamente `MEDIA`, pois o código utiliza `env.MEDIA`.

### Ou conferir pelo painel Cloudflare

1. Abra **Workers & Pages → hylex → Settings → Bindings**.
2. Confira se existe um binding do tipo **R2 bucket**.
3. Variable name: `MEDIA`.
4. Bucket: `hylex`.

Se já existir corretamente, não crie outro binding duplicado. Mantenha o bloco no `wrangler.toml` versionado para que os próximos deploys do GitHub preservem essa configuração.

Não coloque o endpoint S3, Access Key ID ou Secret Access Key no JavaScript/HTML público. Não precisamos dessas chaves para binding Worker-R2.

## 3. Atualizar arquivos pelo GitHub

Substitua o conteúdo destes quatro arquivos:
- `src/index.js`
- `public/app.js`
- `public/styles.css`
- `public/index.html`

Adicione:
- `migrations/0009_progressive_world_knowledge.sql`
- `wrangler-r2-binding-snippet.toml` (é só uma referência; o trecho deve ser acrescentado ao `wrangler.toml` existente)
- arquivos existentes de `public/race-art/` se ainda não estiverem no repositório.

Preserve `package.json`, lockfile e todos os arquivos de configuração que não estão nesta lista. Não substitua seu `wrangler.toml` inteiro.

Faça **Commit changes** e aguarde o Workers Build.

## 4. O que verificar depois do deploy

Abra `https://SEU-WORKER.workers.dev/api/status`.

Confirme:
- `schemaReady: true`
- `missingTables: []`
- `missingColumns: []`
- `mediaConfigured: true`

Se `mediaConfigured` for `false`, o binding R2 não está ligado ao Worker que foi publicado.

## 5. Testes de funcionamento

### Cena
1. Abra o modo Cena e confirme se o personagem próprio aparece na galeria inferior.
2. Abra o perfil e teste a visibilidade pública/privada.
3. Confira a descoberta gradual de informações do mundo (para registros novos, as etapas começam após 30, 60 e 90 dias; não é necessário esperar para testar o restante da interface).
4. Envie uma imagem de perfil para testar o R2.
5. Abra Inventários e confira se o Mestre pode selecionar personagens e acessar inventários ocultos.

### Card
1. Abra o modo Card.
2. Confira os Cards adquiridos na galeria inferior.
3. Selecione outro Card para testar a regra de troca e o histórico.

### Mestre
1. Confira a barra lateral minimizada: deve restar apenas a coluna de ícones flutuantes.
2. Confira o botão de fechar, que esconde também os ícones, e o botão superior para reabrir.
3. Abra Dashboard, Banco, Inventários, Crafting, Bosses, Missões e Pets.
4. Se algum módulo falhar, consulte os Logs do Worker e o painel de diagnóstico.

## Importante
- Não execute migrations 0001 a 0008 novamente.
- A migration 0009 é aplicada uma única vez.
- Não recrie o bucket `hylex`.
- Não torne o bucket público apenas para carregar imagens.
- Não exponha credenciais S3.
- Preserve seu `wrangler.toml` e apenas acrescente o bloco `[[r2_buckets]]`.
