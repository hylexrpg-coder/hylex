# Hylex Verse v0.5.0 — Parte 5: política, guerras e simulação temporal

Esta versão parte do projeto completo v0.4.0 e conclui a Parte 5 do Hylex World.

## O que mudou

- Relações políticas recalculam tensão ao longo dos ciclos. Alianças e comércio tendem a estabilizar conforme a estabilidade das partes; rivalidades e hostilidades podem aumentar a tensão. Rivalidade pode escalar para hostilidade e hostilidade pode recuar para rivalidade. Mudanças de categoria produzem eventos, respeitando a visibilidade das civilizações.
- Guerras permitem vários pontos de conflito simultâneos. A simulação considera poder militar, população, moral, abastecimento, estabilidade e intensidade de cada frente. A variação usa uma semente determinística baseada no mapa, guerra, frente, dia e ciclo; a mesma situação reproduz o mesmo resultado.
- Uma frente pode avançar para um lado ou outro e, quando atinge o limiar, registrar conquista territorial. Controle, controlador anterior/novo, dia e motivo são gravados no histórico.
- Frentes ativas reduzem segurança regional, aumentam criminalidade e pressionam prosperidade, alimentos, estabilidade e preços. Quando o Mestre retira o último ponto ativo de uma região, a segurança e a estabilidade começam a se recuperar. Se for o último ponto ativo da guerra, a guerra entra em cessar-fogo automaticamente.
- O relógio é individual por mapa. Modos: pausado, avanço manual ou automático. O Mestre escolhe entre 1 e 365 dias por ciclo e intervalos automáticos de 15 minutos a 7 dias.
- Cada ciclo possui reserva contra execução duplicada, status, origem manual/automática, período, resumo e histórico. As alterações de um ciclo são gravadas em batch transacional. Um ciclo automático que falhar pausa aquele mundo e registra a falha; não fica repetindo sem intervenção.
- O Cron de 15 minutos processa até cinco mundos vencidos por execução. O fechamento diário HAREX às 23:00 UTC continua ativo.

## Migration D1 — obrigatória

Aplique `migrations/0022_world_politics_wars_simulation.sql` uma única vez, após confirmar que a migration `0021_world_economy_ecology_exploration.sql` já foi aplicada.

A migration cria as tabelas `world_simulation_state`, `world_civilization_stats`, `world_political_relations`, `world_wars`, `world_war_fronts`, `world_territory_control`, `world_territory_history`, `world_world_events` e `world_simulation_cycles`.

Não execute a migration 0022 mais de uma vez. Em uma instalação mais antiga, aplique todas as migrations pendentes em ordem numérica, até a 0022.

## Configuração do Cron no Cloudflare

O modo automático exige um Cron Trigger a cada 15 minutos. O arquivo `wrangler-world-simulation-cron-snippet.toml` mostra a combinação com o fechamento diário HAREX.

1. Abra o `wrangler.toml` REAL usado no deploy.
2. Se já houver uma seção `[triggers]`, edite apenas a lista `crons`; não crie uma segunda seção.
3. Preserve todas as expressões que sua instalação já utiliza. A combinação fornecida no snippet contém `0 23 * * *` e `*/15 * * * *`.
4. Preserve database_id, bindings, secrets, variáveis e demais configurações reais. O pacote não substitui o arquivo de configuração real da sua conta.
5. Publique o Worker depois de aplicar a migration 0022.

O Cron não ativa automaticamente a simulação de todos os mapas. Entre como Mestre em Mundo e Mapas, selecione o mapa e escolha o modo automático no painel de simulação. Até essa configuração, cada mapa permanece pausado ou no modo manual.

## Como testar no site

1. Entre como Mestre e abra Mundo e Mapas.
2. Selecione um mapa com pelo menos duas civilizações.
3. Cadastre relações políticas ou declare uma guerra.
4. Adicione uma ou mais frentes de conflito em regiões desse mapa.
5. Defina os dados militares, morais, suprimentos e estabilidade no painel das civilizações.
6. Use o avanço manual de alguns dias para conferir pressão das frentes, alterações econômicas, segurança, criminalidade, diplomacia e histórico.
7. Só depois de conferir o resultado, ative o modo automático e o Cron.

## Segurança e limites

- As operações de guerra, relações, controle territorial e calendário são restritas aos Mestres.
- Jogadores recebem apenas guerras, frentes, eventos e controles territoriais cuja visibilidade permite exibição pública. Nomes e detalhes de facções ocultas não são expostos.
- Retirar uma frente arquiva o ponto e preserva o histórico. Se não restar outra frente ativa na mesma região, os indicadores de segurança começam a se recuperar. Se não restar outra frente ativa na guerra, ela entra em cessar-fogo.
- O avanço automático depende do Cron configurado no Worker; sem ele, o modo automático não executará ciclos no horário esperado.
- A simulação de guerra é uma abstração estratégica do mundo. Ela não substitui a resolução narrativa de combate de personagens nas cenas.
- A validação desta entrega foi local, com verificação de sintaxe e migrations em SQLite. O D1 de produção ainda precisa receber a migration para validar o deploy real.
