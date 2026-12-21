# Arquitetura de cargos — v0.6.1

## Administração da plataforma — v0.6.1

- O acesso de Mestre é mantido separadamente em `hv_platform_admins`; cargos hierárquicos/funcionais do RPG nunca concedem esse acesso.
- Até três Mestres podem ficar ativos ao mesmo tempo. O Mestre ativo mais antigo é migrado como responsável principal (`owner`); os demais são `master`. Contas já suspensas permanecem suspensas; se houver mais de três Mestres ativos legados, somente os três mais antigos continuam ativos.
- O responsável principal é imutável nesta versão e é o único que pode adicionar, suspender, reativar ou remover outros Mestres. Os demais Mestres compartilham os módulos administrativos, auditoria e ferramentas da plataforma.
- O estado efetivo da conta é resolvido pela associação ativa em `hv_platform_admins`, não pelo campo legado `users.role`. Remover um vínculo de Mestre devolve a conta ao acesso normal de jogador sem apagar a conta.
- Reservas de edição em `hv_admin_edit_locks` são temporárias (12 minutos) para cargos, mapas e contas. Os endpoints protegidos recusam gravações feitas por outro Mestre enquanto a reserva estiver ativa.
- `audit_logs` e os snapshots de `hv_admin_change_sets` são protegidos contra alteração/remoção. Reversão automática é limitada a alterações de cargos, permissões e metadados de mapas com comparação do estado atual; ações financeiras e mudanças de mundo exigem correção específica e não são revertidas genericamente.

## Fonte oficial

- `hv_platform_admins` é a fonte oficial do acesso de Mestre na plataforma. `users.role` permanece apenas como compatibilidade histórica; a autenticação usa a associação administrativa ativa.
- `hv_roles` contém a definição dos cargos do RPG e suas configurações.
- `hv_user_roles` liga um cargo diretamente à conta (`user_id`), permitindo múltiplos cargos, modalidade e organização.
- `hv_role_permissions` contém permissões específicas por módulo, ação e modalidade.
- `harex_pay_roles` e `harex_user_pay_roles` são mantidas nesta versão por compatibilidade e histórico; não são a fonte de permissões nem de atribuição principal.

## Modalidade e organização

- `hv_roles.mode_scope`: `scene`, `card` ou `both` define onde o cargo pode existir.
- `hv_user_roles.mode`: `scene`, `card` ou `shared` define onde aquele vínculo foi atribuído.
- `hv_user_roles.organization_key` diferencia organizações e equipes. Ex.: `scene`, `card`, `guilda-azul`, `time-01`.
- Uma hierarquia-base pode ser compartilhada, enquanto os vínculos de cada organização permanecem independentes.
- A mesma conta pode ter vários cargos. O perfil da conta mostra os cargos do modo atual; cargos não são copiados para fichas de personagens.

## Cargos padrão

- Hierárquicos: Líder, Vice-líder, Conselheiro e Líder de time.
- Funcionais: Ficheiro (Cena e Card), Gedo (somente Card) e Organizador de Eventos.
- Mestre não é um cargo hierárquico do RPG: é uma função administrativa da plataforma.

## Permissões conectadas nesta versão

- Conselheiro: gerenciar Regras e Instruções.
- Ficheiro: administrar fichas e árvores do Card, processar pedidos de ficha e conceder acesso temporário; administrar também a biblioteca independente de fichas de Cena.
- Gedo: assumir pedidos e entregar Cards no modo Card.
- Líder e Vice-líder: administrar equipes dentro da modalidade e organização permitidas.
- Organizador de Eventos: criar eventos no módulo de eventos.
- Mestres ativos em `hv_platform_admins`: acesso administrativo total, independentemente da tabela de permissões. O responsável principal administra a equipe de Mestres.

As rotas protegidas verificam as permissões no Worker. Ocultar botões no frontend não é considerado controle de acesso suficiente.

## HAREX BANK

O HAREX BANK consulta vínculos hierárquicos de Card para salário e lista de apresentação. A folha não cria cargos funcionais nem concede permissões. A pessoa é processada uma vez na lista de fechamento, usando o cargo hierárquico de maior prioridade como apresentação. O cálculo salarial continua idempotente por período.

## Fluxos conectados na v0.3.4

- Pedidos de ficha Card limitados a três por conta/dia, com referência HTTP(S), fila do Ficheiro, publicação e acompanhamento do estado.
- Solicitação de acesso a uma ficha específica; Ficheiro concede acesso até a meia-noite no horário de Brasília. A biblioteca inteira não é exposta aos jogadores.
- Com acesso ativo, o jogador solicita um Card ao Gedo. O preço vem da ficha publicada, não do comprador.
- Gedo assume e entrega; somente na entrega o comprador é debitado e o Gedo recebe a recompensa configurada. A operação usa transação D1, saldo condicional e chaves idempotentes.
- Biblioteca independente de fichas de Cena, com atributos ATK/DEF/HP/VG/EN em linhas múltiplas, observações, tags, imagem, preço, personagens vinculados, edição, despublicação e histórico.
- Líderes e Vice-líderes gerenciam equipes por modalidade e organização; cada equipe tem líder, vice-líder e membros.
- Cargos podem ser editados em todos os campos relevantes; histórico por cargo reúne alterações, permissões e atribuições na Auditoria.
- Recompensas por tarefa são configuráveis pelo Mestre e começam em zero, sem valores presumidos.
