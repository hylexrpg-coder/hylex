# Hylex World — Exploration Persistence v1 (Etapa 9)

## Modelo de dados

`world_exploration_attempts` continua sendo o registro bruto, imutável por tentativa: personagem, jogador que acionou, método, atributo, valor, d100, chance calculada, resultado e data.

`world_exploration_progress` é uma projeção agregada por `discovery_id + character_id`:

- `status`: `attempted` ou `discovered`;
- contadores: `attempts_count`, `successes_count`, `partials_count`, `failures_count`;
- último método, atributo, valor, d100, chance e resultado;
- primeiro/último horário e horário da descoberta;
- vínculo com mapa, território, descoberta, dono da ficha e personagem.

A chave única impede que tentativas concorrentes criem linhas duplicadas para o mesmo par personagem/descoberta. O `UPSERT` incrementa os contadores sem apagar a descoberta anterior quando uma tentativa posterior falha.

## Acesso e privacidade

- Mestre: visão consolidada de até 200 registros recentes por mapa, com personagem e jogador.
- Jogador: somente progresso pertencente às fichas de sua conta, até 100 registros recentes por mapa.
- Para jogadores, a consulta não revela descobertas ocultas/secretas que ainda não tenham sido descobertas globalmente.
- Quando um Mestre registra uma tentativa usando a ficha de um jogador, o progresso fica associado ao proprietário da ficha; o histórico bruto continua identificando quem acionou a ação.

## Integração de interface

O painel `Sistemas vivos do mundo` apresenta `Diário de exploração por personagem`, com estado, território, contadores, último método/resultado e data. O histórico geral continua combinando exploração, coleta e recompensas.

## Compatibilidade

Migration `0028_world_exploration_progress.sql` é aditiva. Nenhuma tabela antiga é removida, nenhuma tentativa antiga é migrada ou reescrita. Os registros anteriores permanecem consultáveis em `world_exploration_attempts`; o diário novo começa a acumular a partir da aplicação da migration.

**Todas as migrations acumuladas são reservadas à Etapa 12. Não aplicar nem executar migrations antes dela.**
