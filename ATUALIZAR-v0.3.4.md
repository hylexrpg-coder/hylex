# Atualização v0.3.4

1. Faça backup do D1.
2. Atualize os arquivos do projeto pelo GitHub, preservando seu `wrangler.toml` e configurações Cloudflare.
3. No Cloudflare → D1 → banco `hylex-verse` → Console, execute o conteúdo de `migrations/0018_gedo_scene_sheets_teams.sql` **uma única vez**, depois da migration 0017.
4. Publique o Worker pelo fluxo já usado no projeto.
5. Abra `/api/status` e confirme que `schemaReady` está `true`, sem `missingTables` ou `missingColumns`.
6. No painel Cargos e permissões, confira as permissões de Ficheiro, Gedo, Líder e Vice-líder. Configure os valores de remuneração por tarefa antes de usar entregas pagas.

## O que muda
- O jogador solicita ficha Card (limite de três por dia, com link de referência).
- Ficheiro produz/publica a ficha, vincula ao pedido e decide pedidos de acesso temporário. O acesso concedido termina à meia-noite no horário de Brasília.
- Com acesso válido, o jogador envia um pedido ao Gedo. O preço é herdado da ficha; o comprador não escolhe o valor.
- Gedo assume e entrega. A transação cobra o comprador e credita o Gedo, conforme valor definido pelo Mestre. Sem saldo suficiente, a entrega não é concluída.
- Biblioteca de fichas de Cena é independente do Card e só Ficheiro/Mestre pode administrar.
- Líder/Vice-líder administram equipes dentro da modalidade e organização dos seus vínculos.
- Alterações de cargos e vínculos aparecem na Auditoria.

## Segurança e idempotência
- A autorização é verificada no Worker, não apenas pela interface.
- Uma solicitação de ficha pode gerar no máximo um pedido Gedo.
- Uma entrega só pode ser concluída uma vez. As movimentações financeiras possuem chaves de origem únicas.
- O pagamento por tarefa começa em zero; o Mestre precisa configurar valores explicitamente.

Não execute novamente a migration 0018 após aplicá-la.
