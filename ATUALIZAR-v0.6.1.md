# Atualização corretiva Hylex Verse v0.6.1

## Por que existe esta versão

O diagnóstico `/api/status` informou que estas quatro tabelas ainda não estavam presentes no D1:

- `world_ecology_history`
- `world_exploration_attempts`
- `hv_admin_edit_locks`
- `hv_admin_change_sets`

As definições já constam, respectivamente, nas migrations 0021 e 0023 da v0.6.0. A v0.6.1 inclui uma migration corretiva idempotente para instalações em que essas instruções não chegaram a ser aplicadas ao banco que o Worker está consultando.

## Como atualizar o D1

1. Faça backup do D1 antes de executar qualquer SQL.
2. Confirme que está no banco associado ao Worker/ambiente que apresenta a lista de pendências.
3. Abra `migrations/0024_repair_missing_world_admin_tables.sql` e execute seu conteúdo uma única vez no Console D1.
4. Atualize/recarregue o site e consulte novamente o diagnóstico.

**Não execute novamente as migrations 0021 ou 0023.** A 0024 usa `CREATE TABLE IF NOT EXISTS` e `CREATE INDEX IF NOT EXISTS`; não apaga nem substitui tabelas ou dados já existentes. Ela recria apenas estruturas ausentes e as proteções de auditoria/snapshot, se também estiverem ausentes.

## Sobre o código

O código do Worker já consulta e utiliza os quatro nomes de tabela acima. Não é necessário alterar colunas, bindings, secrets ou Cron para esta correção. Preserve o `wrangler.toml` atual e confirme que o Worker está apontando para o mesmo `database_id` no qual a migration foi executada.

## Validação e limites

A migration corretiva foi testada localmente após executar 0001–0023, simular a ausência das quatro tabelas e executar 0024. Também foi executada uma segunda vez para testar idempotência, e `PRAGMA foreign_key_check` não reportou violações.

Esses testes são locais. Não tenho acesso direto ao seu D1 nem consigo confirmar a execução no ambiente Cloudflare. A confirmação final é o diagnóstico do próprio Worker depois da execução no banco correto.
