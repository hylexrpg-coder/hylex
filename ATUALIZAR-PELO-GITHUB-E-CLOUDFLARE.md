# Atualização Hylex Verse v0.2.5

## O que muda
- Correção da geometria da barra lateral: no desktop, a navegação usa uma coluna Flex real com largura de 204 px expandida e 68 px minimizada. O conteúdo principal ocupa todo o espaço restante, sem transformações ou redução de escala. O botão do cabeçalho continua acessível quando a barra é recolhida ou fechada.
- Card e Cena são modos distintos no mesmo site, com navegação e atalhos próprios. O alternador atualiza o menu imediatamente, direciona à tela inicial do modo e mostra o estado de carregamento correspondente; respostas antigas não podem sobrescrever o modo recém-selecionado.
- Personagem e ficha de Cena é um diretório; formulários de criação/sub-raça/observação só aparecem quando acionados. O inventário abre diretamente no personagem escolhido.
- Temas Carmesim Abissal e Dark Grafite, com texto claro em superfícies escuras e campos escuros. A migration 0011 converte preferências antigas Violeta/Vermelho para Carmesim, preservando zoom e cor personalizada. A migration 0012 cria a biblioteca Card de fichas-base de habilidades e a associação de várias fichas a um Card.

## Etapas
1. Faça backup do D1.
2. No Console do D1 execute, nesta ordem, uma única vez `migrations/0011_theme_presets.sql` e depois `migrations/0012_card_skill_sheets.sql`, após confirmar que 0010 já foi aplicada.
3. Atualize os arquivos do projeto pelo GitHub usando o conteúdo deste ZIP.
4. Preserve seu `wrangler.toml`, `database_id`, secrets e binding R2 `MEDIA`.
5. Aguarde a publicação automática e abra o site com Ctrl+F5.

Não reexecute migrations já aplicadas. A 0013 também deve ser executada apenas uma vez. Não é necessário alterar bucket, secrets ou configuração do Worker.

## Verificações
JavaScript do frontend e Worker, CSS e cadeia SQL foram verificados localmente. Isso não representa deploy real nem teste no navegador da sua conta; confirme após publicar.


## Migration 0013 — Hylex World e HAREX BANK

Depois das migrations 0010, 0011 e 0012, execute `migrations/0013_hylex_world_harex_bank.sql` uma única vez no Console do D1. Ela cria as tabelas do atlas e do sistema financeiro e registra a instituição central HAREX BANK e os critérios iniciais de crédito. Não execute novamente se as tabelas já existirem.

A edição de mapas e as operações administrativas de crédito são exclusivas do Mestre. A migration também cria a tabela de cronograma das parcelas e os registros iniciais da instituição central. Jogadores podem explorar mapas, escolher bancos regionais e, quando aprovados, solicitar e pagar empréstimos. Os saldos Cena e Card permanecem separados.
