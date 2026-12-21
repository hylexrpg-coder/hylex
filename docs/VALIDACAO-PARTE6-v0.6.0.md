# Relatório de validação — Parte 6 (v0.6.0)

## Verificações locais concluídas

- `node --check src/index.js` — aprovado.
- `node --check public/app.js` — aprovado.
- Migrations `0001` a `0023` executadas em sequência em SQLite — aprovadas.
- Integridade referencial (`PRAGMA foreign_key_check`) — sem violações.
- Migração das contas Mestre legadas: o Mestre ativo mais antigo vira responsável principal; contas inativas permanecem suspensas; no máximo três contas legadas ativas ficam ativas após a migração — aprovado.
- Limite de três Mestres ativos — quarto acesso ativo bloqueado pelo banco.
- Proteção do responsável principal — suspensão e remoção bloqueadas pelo banco.
- Reservas por alvo — segunda reserva concorrente bloqueada; reserva expirada pode ser substituída.
- Imutabilidade de `audit_logs` e dos campos de snapshot de `hv_admin_change_sets` — aprovada.
- Transição de status do snapshot para `reverted` — permitida e testada.
- Edição de cargo e substituição de permissões com auditoria e snapshot na mesma transação — testadas em SQLite.
- Atualização e reversão de metadados de mapas (nome, descrição, estilo e imagem), com verificação de estado e histórico — testadas em SQLite.
- Verificação do ZIP após empacotamento — executada separadamente.

## Limites da validação

Os testes foram executados no ambiente local usando SQLite e verificações sintáticas do JavaScript. Não houve implantação no Cloudflare, execução da migration no D1 real, teste no navegador publicado ou teste de concorrência entre três sessões reais. Esses passos devem ser realizados depois do upload escolhido pelo administrador.

## Escopo da reversão

A reversão automática cobre apenas atualização de cargos, permissões de cargos e metadados de mapas (nome, descrição, estilo e imagem), com comparação do estado atual ao snapshot. Alterações financeiras, pagamentos, recompensas, contas, geometrias/territórios e simulação do mundo não recebem reversão genérica para evitar desfazer efeitos dependentes.
