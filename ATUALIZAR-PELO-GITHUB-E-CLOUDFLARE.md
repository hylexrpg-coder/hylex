# Atualização Hylex Verse v0.3.0

## O que muda
- Novo módulo de Árvores de Habilidades no Modo Card, com categorias independentes, orientação em quatro direções e conexões de pré-requisitos.
- Correção da geometria da barra lateral: no desktop, a navegação usa uma coluna Flex real com largura de 204 px expandida e 68 px minimizada. O conteúdo principal ocupa todo o espaço restante, sem transformações ou redução de escala. O botão do cabeçalho continua acessível quando a barra é recolhida ou fechada.
- Card e Cena são modos distintos no mesmo site, com navegação e atalhos próprios. O alternador atualiza o menu imediatamente, direciona à tela inicial do modo e mostra o estado de carregamento correspondente; respostas antigas não podem sobrescrever o modo recém-selecionado.
- Personagem e ficha de Cena é um diretório; formulários de criação/sub-raça/observação só aparecem quando acionados. O inventário abre diretamente no personagem escolhido.
- Temas Carmesim Abissal e Dark Grafite, com texto claro em superfícies escuras e campos escuros. A migration 0011 converte preferências antigas Violeta/Vermelho para Carmesim, preservando zoom e cor personalizada. A migration 0012 cria a biblioteca Card de fichas-base de habilidades e a associação de várias fichas a um Card.

## Etapas
1. Faça backup do D1.
2. No Console do D1 execute as migrations pendentes na ordem: `0011_theme_presets.sql`, `0012_card_skill_sheets.sql`, `0013_hylex_world_harex_bank.sql` e `0014_card_skill_trees.sql`, sempre uma única vez e após confirmar as anteriores.
3. Atualize os arquivos do projeto pelo GitHub usando o conteúdo deste ZIP.
4. Preserve seu `wrangler.toml`, `database_id`, secrets e binding R2 `MEDIA`.
5. Aguarde a publicação automática e abra o site com Ctrl+F5.

Não reexecute migrations já aplicadas. As migrations 0013 e 0014 também devem ser executadas apenas uma vez. Não é necessário alterar bucket, secrets ou configuração do Worker.

## Verificações
JavaScript do frontend e Worker, CSS e migrations 0001–0014 foram verificados localmente. Isso não representa deploy real nem teste no navegador da sua conta; confirme após publicar.


## Migration 0013 — Hylex World e HAREX BANK

Depois das migrations 0010, 0011 e 0012, execute `migrations/0013_hylex_world_harex_bank.sql` uma única vez no Console do D1. Ela cria as tabelas do atlas e do sistema financeiro e registra a instituição central HAREX BANK e os critérios iniciais de crédito. Não execute novamente se as tabelas já existirem.

A edição de mapas e as operações administrativas de crédito são exclusivas do Mestre. A migration também cria a tabela de cronograma das parcelas e os registros iniciais da instituição central. Jogadores podem explorar mapas, escolher bancos regionais e, quando aprovados, solicitar e pagar empréstimos. Os saldos Cena e Card permanecem separados.


## Migration 0014 — Árvores de Habilidades do Card
Depois de confirmar que 0011, 0012 e 0013 já foram aplicadas, execute `migrations/0014_card_skill_trees.sql` uma única vez no Console do D1. Ela cria categorias de árvores, nós de habilidades e conexões de pré-requisitos. Não reexecute se as tabelas já existirem.


## Atualização v0.3.1 — HAREX BANK
1. Faça backup do D1.
2. Execute `migrations/0015_harex_payroll_statements.sql` uma única vez, depois da 0014.
3. No Worker, configure o Cron Trigger `0 23 * * *` (UTC), correspondente a 20h de Brasília.
4. Publique os arquivos e confirme `/api/status` sem tabelas/colunas pendentes.
5. No HAREX BANK do modo Card, cadastre cargos, salários diários e vínculos de jogadores. A primeira lista oficial aparece depois do primeiro fechamento automático.
