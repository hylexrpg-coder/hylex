> **Nota v0.6.1:** se o diagnóstico ainda apontar `world_ecology_history`, `world_exploration_attempts`, `hv_admin_edit_locks` ou `hv_admin_change_sets`, não repita 0021/0023. Siga `ATUALIZAR-v0.6.1.md` e execute somente a migration corretiva 0024.

# Atualização Hylex Verse v0.6.0

## Conteúdo
Esta versão conclui a Parte 6: administração compartilhada, gestão de até três Mestres, reservas temporárias de edição e reversão segura de alterações compatíveis.

## Antes de publicar
1. Faça backup do banco D1 e mantenha o ZIP anterior guardado.
2. Não substitua seu `wrangler.toml` real. Preserve `database_id`, bindings, secrets, rotas, Cron e configuração de R2 existentes.
3. Publique os arquivos do ZIP no GitHub somente quando decidir publicar a versão acumulada.

## Migration D1
Execute uma única vez no Console D1, depois de confirmar que as migrations 0001 a 0022 já foram aplicadas. Execute o conteúdo de `migrations/0023_shared_master_admin_audit.sql`.

A migration:
- cria `hv_platform_admins`, `hv_admin_edit_locks` e `hv_admin_change_sets`;
- migra contas existentes com `users.role='master'` para a lista de Mestres; contas suspensas continuam suspensas e, se existirem mais de três Mestres ativos antigos, somente os três mais antigos permanecem ativos;
- marca o Mestre ativo mais antigo como responsável principal;
- aplica o limite de três Mestres ativos;
- protege o histórico de auditoria e os snapshots contra edição e exclusão.

Se a plataforma ainda não tinha sido inicializada, depois da migration a primeira conta criada pelo fluxo `/api/setup` será registrada como responsável principal.

## Como configurar os três Mestres
1. Entre com a conta do responsável principal.
2. Abra **Administração → Mestres e acesso**.
3. Selecione uma conta de jogador já existente e conceda acesso de Mestre.
4. Repita para a terceira conta, respeitando o limite de três Mestres ativos incluindo o responsável principal.

Somente o responsável principal pode adicionar, suspender, reativar ou remover outros Mestres. Remover o acesso de Mestre não exclui a conta: ela volta a ter acesso de jogador. O responsável principal não pode ser suspenso ou removido nesta versão.

## Reservas de edição
Use **Mestres e acesso → Reservas de edição** para reservar um cargo, mapa ou conta antes de alterar. Ao abrir a edição de um cargo, a reserva é adquirida automaticamente. As reservas expiram em 12 minutos; podem ser liberadas manualmente pelo responsável ou por quem as adquiriu. Gravações nos fluxos protegidos são recusadas enquanto outro Mestre possui a reserva.

## Auditoria e reversão
Em **Administração → Auditoria**, o histórico mostra ações dos três Mestres. A reversão automática é oferecida para atualização de cargos, permissões de cargos e metadados de mapas (nome, descrição, estilo e imagem). Antes de reverter, o servidor compara o registro atual com o snapshot salvo; se outro Mestre já tiver alterado o mesmo conteúdo, a reversão é bloqueada. Alterações de contas, geometrias, regiões, recursos, guerras, movimentações financeiras, pagamentos e recompensas não possuem reversão genérica nesta versão.

## Cron e configurações
Nenhum novo Cron é necessário para a Parte 6. Preserve os Cron jobs já existentes da HAREX e da simulação mundial.

## Testes locais
Foram verificadas as migrations 0001–0023 em SQLite, integridade referencial, limite de três Mestres, proteção do responsável principal, unicidade das reservas e imutabilidade de auditoria/snapshots. A implantação no D1 real e o teste com as três contas ainda precisam ocorrer no ambiente publicado.
