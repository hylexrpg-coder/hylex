# Hylex Verse RPG Manager — v0.2.4

Plataforma do Hylex Verse com dois ambientes independentes (Cena e Card), conta central de jogador, painel do Mestre e infraestrutura Cloudflare Workers + D1 + R2. O projeto é preparado para atualização pelo navegador, sem CMD ou PowerShell.

## Stack
- **Cloudflare Workers:** API, autenticação e entrega autorizada de imagens.
- **Cloudflare D1:** jogadores, personagens, fichas, bancos, inventário, conteúdo e auditoria.
- **Cloudflare R2:** imagens de perfil, personagens e catálogo, com bucket privado.
- **Frontend:** HTML, CSS e JavaScript sem etapa de build.

## Recursos principais
- Autenticação com senha provisória e troca obrigatória no primeiro acesso.
- Conta Mestre também participa como jogador, com personagem Cena e perfil/coleção Card.
- Modos Cena e Card separados, com carteiras independentes.
- Cadastro de personagem com escolha de raça e sub-raça; categoria inicial F-.
- Perfil de Cena com privacidade por seção, inventário configurável e descoberta progressiva de informações.
- Perfis de conta com foto de perfil e capa; perfis de personagem de Cena com retrato e capa.
- Galeria inferior de personagens e cards vinculada ao modo atual.
- Bancos e extratos separados por modalidade.
- Itens, pets, habilidades, receitas, crafting, bosses, missões, cenas e d100.
- Diretório de jogadores, regras, times, eventos, Arena e painel administrativo/auditoria.
- Barra lateral expandida com nomes dos módulos, atalhos rápidos e opção de recolher/fechar; no modo minimizado, fica ancorada à esquerda com botão permanente para expandir novamente.
- Navegação otimizada: a estrutura principal permanece montada ao trocar páginas; busca rápida de módulos e central visual de notificações.
- Preferências pessoais: temas violeta, azul, ciano, vermelho, dourado e verde; cor de destaque personalizada; zoom de 50% a 180% em passos de 5%.
- Preferências de aparência salvas por conta e carregadas automaticamente em novos acessos.
- Diagnóstico do D1 com geração de SQL para tabelas/colunas pendentes, incluindo estruturas de Cena e personalização.

## R2 existente
Bucket: `hylex`  
Binding do Worker: `MEDIA`

O bucket permanece privado. O frontend não usa endpoint S3 nem chaves de acesso. O Worker utiliza `env.MEDIA` para uploads e leituras autenticadas.

Consulte `R2-CONFIGURACAO.md` e `wrangler-r2-binding-snippet.toml`. Preserve o `wrangler.toml` específico da sua conta, principalmente o nome do Worker e o `database_id` real do D1; não substitua esse arquivo pelo snippet.

## Atualização do banco D1
A migration `migrations/0010_preferences_profile_covers.sql` foi introduzida na v0.2.2. A v0.2.3 não adiciona alterações ao schema D1; mantenha as migrations já aplicadas.

Caso ainda não tenha aplicado a migration 0010, faça isso **uma única vez**, depois das migrations anteriores (0001–0009), no Console do banco D1. Ela adiciona:
- `users.avatar_url` e `users.cover_url`;
- `scene_characters.cover_image_url`;
- a tabela `user_preferences`, com tema, cor personalizada e zoom.

Não execute novamente uma migration se as colunas ou a tabela já existirem. Se o diagnóstico `/api/status` indicar outras tabelas pendentes, trate essas pendências antes de usar os módulos correspondentes. A tela de diagnóstico também mostra o SQL necessário quando reconhece uma ausência.

## Publicar pelo GitHub / Cloudflare
1. Faça backup do D1 antes da atualização.
2. No GitHub, atualize os arquivos do projeto com o conteúdo desta versão.
3. Preserve o `wrangler.toml` já configurado na sua instalação. Não substitua o `database_id` nem os secrets.
4. Confirme que o binding R2 `MEDIA` continua apontando para o bucket `hylex`.
5. Não há migration nova na v0.2.3. Só aplique a migration 0010 se ainda não a executou na atualização v0.2.2.
6. Faça commit no GitHub e confirme a publicação em Workers & Pages → Deployments.
7. Abra `/api/status` e confira `schemaReady: true`, `missingTables: []`, `missingColumns: []` e `mediaConfigured: true`.

O deploy real e o funcionamento do R2 dependem da configuração da conta Cloudflare do proprietário; o pacote não afirma que essa publicação foi realizada.

## Testes feitos nesta entrega
- `node --check` no Worker e no frontend.
- A sequência de migrations 0001–0010 já foi validada em SQLite local durante a v0.2.2.
- A v0.2.3 não acrescenta SQL nem exige alteração do schema D1.
- O pacote mantém a configuração D1/R2 específica da instalação fora de qualquer arquivo de segredo.
