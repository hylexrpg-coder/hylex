# Hylex Verse RPG Manager — v0.3.3

Plataforma do Hylex Verse com dois ambientes independentes (Cena e Card), conta central de jogador, painel do Mestre e infraestrutura Cloudflare Workers + D1 + R2. O projeto é preparado para atualização pelo navegador, sem CMD ou PowerShell.


## v0.3.3 — Cargos vinculados às contas e permissões centrais
- Criado cadastro central de cargos separado do HAREX BANK.
- Vínculos de cargos pertencem à conta do usuário e suportam múltiplos cargos, modalidade e organização.
- Separadas categorias hierárquicas e funcionais; Mestre continua sendo o único administrador geral da plataforma.
- Criados os cargos funcionais padrão Ficheiro, Gedo e Organizador de Eventos, além de Líder, Vice-líder e Conselheiro.
- Permissões são verificadas no Worker para biblioteca de regras, fichas/árvores do Card e criação de eventos.
- Ficheiro recebe acesso de gestão à biblioteca de fichas e árvores do Card; Organizador de Eventos pode criar eventos; Conselheiro pode administrar Regras e Instruções.
- HAREX BANK consulta os cargos hierárquicos centrais para salários; cargos funcionais não entram na folha diária.
- Migração 0017 preserva e converte os cargos e vínculos antigos do HAREX BANK.

## v0.3.2 — Correção do HAREX BANK e biblioteca de regras
- Corrigido o acesso à propriedade `id` de formulários, evitando a exceção no modo Card.
- Regras e Instruções agora é uma biblioteca por categorias navegáveis, com páginas de explicação.
- Migration 0016: biblioteca de categorias e páginas.

## v0.3.1 — HAREX BANK: folha diária e extratos
Execute `migrations/0015_harex_payroll_statements.sql` uma única vez depois da 0014. Esta atualização adiciona cargos remunerados do Card, atribuição de múltiplos cargos, folha diária idempotente às 20h de Brasília, fechamento congelado para a lista Portadores do Pataco e extratos diários/semanais/mensais com botão de cópia.

**Ative o Cron Trigger:** Cloudflare usa UTC; configure `0 23 * * *` (23:00 UTC = 20:00 em Brasília). Instruções em `ATUALIZAR-HAREX-0015.md` e snippet `wrangler-harex-cron-snippet.toml`. Sem esse trigger, o Worker não executará o fechamento automático.

## v0.3.0 — Árvores de Habilidades do Card
Execute `migrations/0014_card_skill_trees.sql` uma única vez no Console do D1, depois de confirmar que as migrations 0011, 0012 e 0013 já foram aplicadas. A migration cria árvores, nós e conexões de pré-requisitos para o catálogo de habilidades do Modo Card. Não execute novamente se as tabelas já existirem.

## Stack
- **Cloudflare Workers:** API, autenticação e entrega autorizada de imagens.
- **Cloudflare D1:** jogadores, personagens, fichas, bancos, inventário, conteúdo e auditoria.
- **Cloudflare R2:** imagens de perfil, personagens e catálogo, com bucket privado.
- **Frontend:** HTML, CSS e JavaScript sem etapa de build.

## Recursos principais
- Autenticação com senha provisória e troca obrigatória no primeiro acesso.
- Conta Mestre também participa como jogador, com personagem Cena e perfil/coleção Card.
- Modos Cena e Card separados, com menus, carteiras, fichas e informações independentes.
- Biblioteca Card de fichas-base de habilidades, técnicas, passivas e autoridades; um Card pode ser vinculado a várias fichas-base. As habilidades do Modo Cena permanecem em estrutura própria.
- Cadastro de personagem com escolha de raça e sub-raça; categoria inicial F-.
- Perfil de Cena com privacidade por seção, inventário configurável e descoberta progressiva de informações.
- Perfis de conta com foto de perfil e capa; perfis de personagem de Cena com retrato e capa.
- Galeria inferior de personagens e cards vinculada ao modo atual.
- HAREX BANK: bancos regionais, contas Cena/Card separadas, critérios de crédito configuráveis pelo Mestre, aprovação manual, empréstimos e livro-razão.
- Hylex World: atlas hierárquico (mundo, continente, reino, região, cidade, distrito e estabelecimento), mapas ilustrados ou vetoriais, regiões com indicadores e pontos de interesse; edição exclusiva do Mestre.
- Itens, pets, habilidades, receitas, crafting, bosses, missões, cenas e d100.
- Diretório de jogadores, regras, times, eventos, Arena, cargos vinculados às contas e painel administrativo/auditoria.
- Barra lateral expandida com nomes dos módulos, atalhos rápidos e opção de recolher/fechar; no modo minimizado, fica ancorada à esquerda com botão permanente para expandir novamente.
- Navegação otimizada: a estrutura principal permanece montada ao trocar páginas; busca rápida de módulos e central visual de notificações.
- Preferências pessoais: tema Carmesim Abissal (padrão) ou Dark Grafite, além de violeta, azul, ciano, vermelho, dourado e verde; cor de destaque personalizada com cálculo de contraste para texto dos botões; zoom de 50% a 180% em passos de 5%.
- Preferências de aparência salvas por conta e carregadas automaticamente em novos acessos.
- Diagnóstico do D1 com geração de SQL para tabelas/colunas pendentes, incluindo estruturas de Cena e personalização.

## Cargos e permissões
A arquitetura de cargos da v0.3.3 está documentada em `docs/ARQUITETURA-DE-CARGOS.md`. Ela separa conta, catálogo de cargos, permissões e remuneração.

## R2 existente
Bucket: `hylex`  
Binding do Worker: `MEDIA`

O bucket permanece privado. O frontend não usa endpoint S3 nem chaves de acesso. O Worker utiliza `env.MEDIA` para uploads e leituras autenticadas.

Consulte `R2-CONFIGURACAO.md` e `wrangler-r2-binding-snippet.toml`. Preserve o `wrangler.toml` específico da sua conta, principalmente o nome do Worker e o `database_id` real do D1; não substitua esse arquivo pelo snippet.

## Atualização do banco D1
As migrations `0010_preferences_profile_covers.sql`, `0011_theme_presets.sql`, `0012_card_skill_sheets.sql`, `0013_hylex_world_harex_bank.sql` e `0014_card_skill_trees.sql` compõem as atualizações de perfil, aparência e fichas-base de Card.

Se 0010 ainda não foi aplicada, execute-a uma única vez depois de 0001–0009. Depois execute 0011, 0012, 0013, 0014 e 0015, nesta ordem, uma única vez cada. As novas estruturas incluem:
- `users.avatar_url` e `users.cover_url`;
- `scene_characters.cover_image_url`;
- a tabela `user_preferences`, com tema, cor personalizada e zoom;
- os temas Carmesim Abissal e Dark Grafite;
- `card_skill_sheets` e `card_catalog_skill_sheets`, para manter fichas-base reutilizáveis no Modo Card e associá-las aos Cards;
- `card_skill_trees`, `card_skill_tree_nodes` e `card_skill_tree_edges`, para organizar categorias e dependências em árvores de habilidades.

Não execute novamente uma migration se as colunas ou a tabela já existirem. Se o diagnóstico `/api/status` indicar outras tabelas pendentes, trate essas pendências antes de usar os módulos correspondentes. A tela de diagnóstico também mostra o SQL necessário quando reconhece uma ausência.

## Publicar pelo GitHub / Cloudflare
1. Faça backup do D1 antes da atualização.
2. No GitHub, atualize os arquivos do projeto com o conteúdo desta versão.
3. Preserve o `wrangler.toml` já configurado na sua instalação. Não substitua o `database_id` nem os secrets.
4. Confirme que o binding R2 `MEDIA` continua apontando para o bucket `hylex`.
5. Execute somente as migrations ainda pendentes, na ordem 0011 → 0012 → 0013 → 0014 → 0015. Não repita nenhuma migration já aplicada.
6. Faça commit no GitHub e confirme a publicação em Workers & Pages → Deployments.
7. Abra `/api/status` e confira `schemaReady: true`, `missingTables: []`, `missingColumns: []` e `mediaConfigured: true`.

O deploy real e o funcionamento do R2 dependem da configuração da conta Cloudflare do proprietário; o pacote não afirma que essa publicação foi realizada.

## Testes feitos nesta entrega
- `node --check` no Worker e no frontend.
- CSS analisado sem erros de parsing.
- Migrations 0001–0014 executadas em SQLite local; a associação de fichas-base a Cards, a estrutura do Hylex World, os bancos regionais, os empréstimos com cronograma de parcelas, o cálculo de patrimônio líquido e a verificação de chaves estrangeiras foram testados.
- Layout desktop verificado em Chromium: sidebar 204 px expandida, 68 px minimizada e conteúdo principal ocupando o espaço restante; ao ocultar, o conteúdo ocupa a largura total.
- Não foi realizado deploy nem teste na conta Cloudflare real.


## v0.2.5 — modos independentes e interface abissal

- Sidebar desktop minimizada continua como coluna real do Grid; a página principal permanece na segunda coluna e não é comprimida.
- Os modos Card e Cena recriam imediatamente seus próprios menus e atalhos. Card abre seu catálogo; Cena abre o diretório de personagens de Cena.
- O diretório de Personagens e fichas de Cena lista os personagens existentes; cadastro e cadastros auxiliares ficam ocultos até solicitação por botão.
- Temas Carmesim Abissal e Dark Grafite com fundos escuros e texto claro de alto contraste.
- Aplicar a migration `0011_theme_presets.sql` uma única vez após 0010.

## v0.2.8 — Navegação e formulários sob demanda

- O Hylex World aceita mapas ilustrados enviados como imagem para R2 e mapas vetoriais com regiões, polígonos normalizados, cores e marcadores. Hierarquia: mundo → continente → reino → região → cidade → distrito → estabelecimento.
- O Mestre é o único perfil autorizado a criar, editar e remover mapas, regiões e pontos de interesse.
- O HAREX BANK mantém a carteira Cena e a carteira Card separadas. Bancos regionais têm juros anuais, manutenção, tarifas, reputação e região de atendimento. O jogador escolhe sua instituição em cada modalidade.
- A pontuação de crédito é explicável: patrimônio líquido gera 1 ponto por 100.000 CR, descontando dívidas ativas; os demais critérios e pesos são configurados pelo Mestre e aceitam ajustes positivos ou negativos com justificativa.
- Aprovação, limite manual, empréstimos, juros proporcionais ao prazo, cronograma de parcelas, pagamentos e livro-razão auditável.
- A migration 0013 é necessária para Hylex World/HAREX BANK; a 0014 é necessária para as árvores de habilidades do Card.


## v0.2.8 — Navegação e formulários sob demanda
- Barra lateral minimizada corrigida para funcionar como coluna flutuante de ícones centralizada, sem redimensionar o conteúdo principal.
- Painel inferior de personagem restrito às páginas Personagens e Fichas e Inventário.
- Formulários dos módulos Cena/Card passam a iniciar fechados e são abertos por botões de ação.
- Editor de mapas começa recolhido; “Criar mapa ou submapa” fica como controle de abertura.
