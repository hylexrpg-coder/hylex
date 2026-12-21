# Arquitetura de cargos — v0.3.3

## Fonte oficial

- `users.role='master'` continua identificando o Mestre, único administrador geral da plataforma.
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
- Ficheiro: cadastrar fichas-base e administrar árvores de habilidades do Card.
- Organizador de Eventos: criar eventos no módulo de eventos.
- Mestre: acesso administrativo total, independentemente da tabela de permissões.

As rotas protegidas verificam as permissões no Worker. Ocultar botões no frontend não é considerado controle de acesso suficiente.

## HAREX BANK

O HAREX BANK consulta vínculos hierárquicos de Card para salário e lista de apresentação. A folha não cria cargos funcionais nem concede permissões. A pessoa é processada uma vez na lista de fechamento, usando o cargo hierárquico de maior prioridade como apresentação. O cálculo salarial continua idempotente por período.

## Próximas integrações recomendadas

1. Implementar o fluxo completo do Gedo: fila de pedidos, entrega, cobrança do comprador, crédito por tarefa e ledger idempotente.
2. Implementar o fluxo de fichas do Ficheiro no modo Cena, sem misturar as fichas narrativas com fichas-base do Card.
3. Ligar Líder, Vice-líder e Líder de time aos módulos de organização e gestão de equipes, com permissões explicitamente configuradas pelo Mestre.
4. Evoluir o editor de cargos para edição completa e histórico de alterações, além de criação e atribuição.
5. Criar uma matriz de permissões por módulo/ação e testes automatizados de autorização para cada endpoint sensível.
