# Atualização v0.3.3 — Cargos vinculados às contas

1. Faça um backup do banco D1 antes de atualizar.
2. Atualize os arquivos do projeto no GitHub com os arquivos deste pacote. Preserve `wrangler.toml`, `database_id`, bindings, secrets e a configuração do bucket R2.
3. No Cloudflare, abra **Workers & Pages → D1 → hylex-verse → Console**.
4. Execute o conteúdo de `migrations/0017_account_roles_permissions.sql` **uma única vez**, depois das migrations 0001 a 0016. A migration cria o cadastro central de cargos, os vínculos por conta e as permissões, além de migrar os cargos e vínculos antigos do HAREX BANK.
5. Publique o Worker atualizado e recarregue o site com atualização forçada.

## O que mudou
- Cargos agora são vinculados à conta de usuário, não ao cadastro do banco.
- Uma conta pode ter vários cargos e vínculos separados por Cena/Card e organização.
- O Mestre administra o catálogo, as atribuições e as permissões.
- O HAREX BANK usa cargos hierárquicos centrais para calcular salários. A folha não é mais a fonte de permissões.
- Ficheiro, Gedo, Organizador de Eventos e os cargos hierárquicos padrão são cadastrados separadamente.

## Atenção
- Não execute novamente a migration 0017 depois de aplicada.
- Não apague as tabelas antigas `harex_pay_roles` e `harex_user_pay_roles` nesta versão: elas são mantidas para compatibilidade e preservação dos dados históricos.
- O Gedo ainda não tem o fluxo completo de entrega de Cards e pagamento por tarefa nesta versão.
- O Ficheiro já pode administrar as fichas-base e árvores do Card; o fluxo de fichas de Cena ainda precisa ser implementado.
- As permissões são aplicadas no servidor para as ações já integradas. Não atribua permissões adicionais esperando que módulos ainda não conectados passem a funcionar automaticamente.
