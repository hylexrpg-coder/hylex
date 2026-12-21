# HAREX BANK — folha diária e extratos (migration 0015)

## O que esta atualização adiciona
- Cargos remunerados exclusivos da folha do RPG Card, com seção e ordem hierárquica.
- Vários cargos por pessoa; cada pessoa aparece uma única vez na lista, na posição do cargo de maior salário/hierarquia.
- Salário diário automático às 20h de Brasília. O maior salário é a base; cargos marcados como remuneração adicional podem somar.
- Fechamento diário imutável e lista financeira para copiar no WhatsApp, com saldo congelado no fechamento.
- Extratos diário (20h a 20h), últimos 7 dias e últimos 30 dias, com saldo inicial/final e botão de copiar.
- Extratos unem movimentações da carteira e do livro-razão de empréstimos.
- Pagamentos de salário são idempotentes por pessoa e dia; reexecução do cron não duplica pagamento.

## Banco D1
Faça backup e execute `migrations/0015_harex_payroll_statements.sql` uma única vez, depois das migrations 0001–0014 já aplicadas. A migration adiciona a coluna `source_key` em `wallet_transactions`; não a execute novamente.

## Cron das 20h
Cloudflare Cron Triggers usa UTC. 23:00 UTC equivale a 20:00 no horário de Brasília. No Dashboard: Workers & Pages → seu Worker → Settings → Triggers → Cron Triggers → Add Cron Trigger → `0 23 * * *`.
Também pode copiar a seção `[triggers]` de `wrangler-harex-cron-snippet.toml` para o `wrangler.toml` existente. Não substitua o arquivo nem altere D1, R2 ou secrets.

## Configuração inicial
No HAREX BANK → Card, o Mestre cria os cargos remunerados, informa seção (por exemplo Conselho ou Membros), ordem hierárquica, salário diário e se o salário pode acumular com o maior salário da pessoa. Depois vincula cada pessoa aos cargos. Pessoas sem cargo aparecem como Membro, sem salário.

A lista de WhatsApp só é atualizada no fechamento automático das 20h. Antes do primeiro fechamento, ainda não existe lista oficial para copiar. O saldo e as transações continuam em tempo real.

## Limites desta entrega
Esta atualização implementa a folha diária por cargos configurados no HAREX BANK. Recompensas por produção de ficha/card continuam dependendo dos fluxos de entrega de Ficheiro/Gedo, que ainda não existem na base atual; não são simuladas como pagamento automático nesta etapa. O cron depende de estar habilitado no Worker Cloudflare.
