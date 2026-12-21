# Changelog — v0.3.3

## Cargos e permissões vinculados às contas
- Criado cadastro central `hv_roles`, com categoria, modalidade, organização, hierarquia e remuneração opcional.
- Criada tabela `hv_user_roles`: cada vínculo referencia diretamente uma conta, com modalidade e organização; a mesma pessoa pode acumular cargos.
- Criada tabela `hv_role_permissions` e verificação de permissões no Worker.
- Mestre segue como papel administrativo de plataforma (`users.role='master'`); cargos do RPG não elevam privilégios administrativos.
- Migrados cargos e vínculos antigos do HAREX BANK, sem apagar o histórico financeiro.
- Folha do HAREX BANK passa a consultar cargos hierárquicos centrais; cadastro de cargos funcionais fica fora da folha.
- Adicionado painel Mestre para cadastrar cargos, atribuir vínculos e configurar permissões.
- Perfil da conta exibe os cargos vinculados na modalidade atual.
- Ficheiro pode administrar fichas-base e árvores de habilidades do Card; Conselheiro administra a biblioteca de regras; Organizador de Eventos cria eventos.
- Migration `0017_account_roles_permissions.sql`.

## Limites desta etapa
- O fluxo de produção/entrega de Cards pelo Gedo e os pagamentos por tarefa ainda não estão implementados.
- A gestão funcional do Ficheiro no modo Cena ainda depende da implementação do editor/fluxo de fichas de Cena.
- Cargos hierárquicos não recebem permissões de gestão automaticamente; cada permissão precisa ser concedida pelo Mestre.

## v0.3.1 — HAREX BANK: folha e extratos
- Cargos remunerados do Card, múltiplos vínculos por pessoa, hierarquia e regra de remuneração adicional configurável.
- Folha diária automática às 20h de Brasília, com proteção contra pagamento duplicado em reexecuções.
- Fechamento diário congelado e lista Portadores do Pataco copiável para WhatsApp, uma linha por pessoa.
- Extratos diários (20h–20h), semanais e mensais, incluindo carteira e livro-razão de empréstimos, com saldo inicial/final e cópia individual.
- Migration 0015 e instrução de Cron Trigger UTC.

## v0.3.0
- Adicionada a estrutura de Árvores de Habilidades exclusiva do Modo Card.
- Criadas categorias/árvores independentes, como habilidades físicas, energéticas, mágicas e manipulações.
- Cada árvore pode ser configurada para crescer para baixo, para cima, para a esquerda ou para a direita.
- Fichas-base podem ser adicionadas a árvores e conectadas por relações de pré-requisito.
- A API impede conexões entre habilidades que não pertencem à mesma árvore e bloqueia ciclos.
- Incluída visualização adaptável com níveis, nós e lista explícita das conexões.
- Adicionada migration 0014_card_skill_trees.sql.
- A administração da árvore permanece protegida pela permissão Mestre existente nesta versão; a concessão de permissões ao cargo funcional Ficheiro depende da implementação do sistema de cargos.

## v0.2.9
- Corrigida a identificação de versão dos arquivos CSS/JS para invalidar cache antigo do navegador.
- Preferências da barra lateral isoladas das versões anteriores.
- Reforçado o layout desktop: sidebar minimizada flutuante fora do fluxo; conteúdo principal permanece com largura integral.

# Changelog — v0.2.5

## Modos Cena e Card separados
- O alternador superior leva imediatamente à página inicial do modo selecionado e atualiza menu, atalhos e destaque da navegação.
- Cena possui diretório de personagens, fichas narrativas, habilidades de Cena, inventário, crafting, missões, pets e banco próprios.
- Card possui catálogo/coleção, banco próprio, Arena/Times/Eventos e biblioteca independente de fichas-base de habilidades.
- Cards podem ser criados a partir de uma ou mais fichas-base reutilizáveis; isso não compartilha registros com as habilidades das fichas de Cena.

## Personagens e formulários
- “Personagens e fichas de Cena” abre primeiro o diretório de personagens cadastrados.
- Cadastro de personagem e cadastros auxiliares ficam recolhidos até o usuário acionar os botões correspondentes.
- O acesso ao inventário a partir de um personagem navega diretamente para o inventário, sem redefinir a página para a raiz do modo.

## Sidebar e layout
- Layout desktop passa a usar trilhos Flex explícitos: 204 px expandida e 68 px minimizada.
- O conteúdo principal mantém a largura restante e não sofre escala ou compressão indevida ao recolher a sidebar.
- Barra totalmente oculta libera a largura completa; o botão do cabeçalho continua disponível para restaurar a barra.
- A lista de ícones possui rolagem própria em alturas reduzidas; no celular permanece como gaveta lateral.

## Tema e acessibilidade visual
- Carmesim Abissal é o tema padrão, com preto, carmesim e violeta; Dark Grafite oferece uma alternativa neutra.
- Texto e campos usam cores claras sobre superfícies escuras.
- Botões principais calculam o melhor foreground e ajustam a superfície em cores de destaque intermediárias para buscar contraste mínimo de 4.5:1.
- Migrations 0011 atualiza o catálogo de temas e 0012 cria as fichas-base Card.

## Verificações
- Sintaxe JavaScript do frontend e Worker.
- Parsing CSS sem erros.
- Migrations 0001–0012 executadas em SQLite local; relações Card/fichas e `PRAGMA foreign_key_check` verificadas.
- Geometria desktop conferida no Chromium com sidebar expandida, minimizada e oculta.
- Não houve publicação na Cloudflare nem teste na conta real.

---

# Changelog — v0.2.4

## Correção definitiva da barra lateral
- Removidas as regras efetivas conflitantes que alternavam a barra minimizada entre `sticky`, `fixed` e alinhamento vertical central.
- No desktop, a barra minimizada fica ancorada à esquerda, abaixo do cabeçalho e até o limite inferior da janela, sem usar `top: 50%` nem `translateY(-50%)`.
- A lista de ícones permanece em uma área com rolagem própria quando não cabe na altura disponível.
- O botão de expandir permanece visível no topo da barra minimizada.
- O botão do cabeçalho também permanece visível quando a barra está minimizada ou fechada.
- Ícones, títulos e rótulos acessíveis dos controles são atualizados imediatamente após as ações.
- Nenhuma migration D1 nova.

## Verificações
- `node --check` no frontend e no Worker.
- CSS analisado e regras finais de posicionamento auditadas contra regras legadas conflitantes.
- Não foi realizado deploy nem teste na conta Cloudflare real.

---

# Changelog — v0.2.3

## Interface inspirada na referência visual
- Barra lateral redesenhada como painel vertical expandido, com ícones e nomes dos módulos, marca própria, atalhos rápidos e ação “Fechar Barra”.
- Layout padrão inicia com a barra expandida; as preferências antigas do trilho de ícones não forçam mais o menu minimizado após a atualização.
- A barra pode ser recolhida pelo botão de menu e reaberta; no celular continua como painel lateral deslizante.
- Barra superior redesenhada com alternador Cena/Card, busca rápida de módulos, botão de notificações e avatar.
- Busca rápida funcional por nome de módulo, com atalho Ctrl+K / Cmd+K.
- A central de notificações apresenta estado vazio até o backend de notificações ser implementado; não simula avisos existentes.
- Área de conteúdo expandida para aproveitar melhor a largura da tela.
- Perfil público de personagem reorganizado em hero cinematográfico, retrato destacado, indicadores disponíveis e painel lateral de inventário.
- Painel do inventário respeita as permissões existentes e não revela contagens ou itens ocultos.
- Galeria inferior de personagens mantida, reposicionada para não cobrir o conteúdo principal.
- Tema visual atualizado para base preta/carmesim com detalhes violeta, mantendo as preferências de destaque salvas pelo usuário.

## Navegação
- Cliques no menu e nas rotas rápidas atualizam somente o conteúdo e o estado ativo quando não é necessário reconstruir a estrutura global.
- Recolher/fechar/abrir a barra usa novas chaves locais versionadas; a primeira abertura após esta atualização volta ao menu expandido.

## Banco e publicação
- Nenhuma migration nova. A v0.2.3 mantém o schema e as APIs da v0.2.2.
- A migration `0010_preferences_profile_covers.sql` continua necessária apenas para instalações que ainda não a aplicaram.

## Verificações desta entrega
- `node --check` no frontend e no Worker.
- CSS analisado; estrutura de navegação e strings dinâmicas verificadas.
- Migrations não foram modificadas nesta versão.
- Não foi realizado deploy nem teste na conta Cloudflare real.

---

# Changelog — v0.2.2

## Navegação e desempenho
- Corrigido o trilho de ícones da barra lateral minimizada: posicionamento ancorado, altura disponível da janela e rolagem interna estável.
- Troca de páginas no mesmo modo preserva a estrutura principal e atualiza apenas o conteúdo.
- Adicionada proteção contra respostas assíncronas antigas substituírem a página selecionada mais recentemente.
- Cache de curta duração e deduplicação de GETs para reduzir requisições repetidas; mutações invalidam o cache.
- Consultas independentes do módulo de banco administrativo passam a ser executadas em paralelo.

## Personalização
- Nova página Configurações.
- Temas de destaque: violeta, azul, ciano, vermelho, dourado e verde.
- Cor de destaque personalizada em hexadecimal.
- Zoom configurável de 50% a 180%, em passos de 5%, com 100% como padrão.
- Preferências persistidas por usuário em D1 e aplicadas no acesso seguinte.

## Perfis e imagens
- Foto de perfil e capa da conta do jogador.
- Capa para o perfil do personagem de Cena, além da imagem principal já existente.
- Uploads integrados ao R2 privado pelo binding `MEDIA`.
- Imagens de conta exibidas no avatar do topo e no diretório de jogadores.
- A capa do personagem não é retornada em perfis de rumor/reserva; respeita a visibilidade do perfil.
- Mestre pode administrar as imagens dos perfis de jogadores.

## Banco e diagnóstico
- Nova migration `0010_preferences_profile_covers.sql`.
- Diagnóstico do D1 detecta separadamente as colunas de avatar e capa, a capa de Cena e a tabela de preferências.
- Tela de diagnóstico gera SQL para as novas estruturas e também para as sete tabelas de crafting/creatures/missions, quando estiverem ausentes.

## Verificações realizadas
- Sintaxe do Worker e do frontend validada com `node --check`.
- Migrations 0001–0010 executadas em sequência em SQLite local de teste; as colunas e a tabela novas foram verificadas.
- Não foi realizado deploy nem teste na conta Cloudflare real nesta entrega.


## v0.2.5
- Sidebar minimizada permanece dentro da primeira coluna do Grid; não usa posicionamento fixo no desktop e não reduz a área principal.
- Alternância Card/Cena atualiza o menu inteiro, os atalhos e a tela inicial específica do modo.
- Personagens e fichas de Cena passam a abrir como diretório; formulários são acionados separadamente.
- Temas Carmesim Abissal e Dark Grafite com contraste explícito.
- Migration 0011 amplia os temas suportados no D1.


## v0.2.5 — Experiência, modos separados e fichas-base Card
- Barra lateral desktop reestruturada em Flex para impedir que a área principal encolha ao minimizar.
- Navegação Card/Cena atualizada imediatamente, com controle de respostas antigas de carregamento.
- Tema Carmesim Abissal e Dark Grafite com contraste para superfícies escuras.
- Diretório de personagens de Cena e formulários acionados por botões.
- Biblioteca Card de fichas de habilidade; Cards podem ser vinculados a várias fichas-base.
- Migration 0011 (temas) e 0012 (fichas-base Card).


## v0.2.6 — Hylex World e HAREX BANK

- Adicionado atlas Hylex World com níveis hierárquicos, mapas ilustrados por imagem, mapas vetoriais SVG, regiões com indicadores e pontos de interesse. Edição restrita ao Mestre.
- Adicionado HAREX BANK com bancos regionais, adesão por modalidade, critérios de pontuação configuráveis, justificativas, aprovação manual, limites e empréstimos com juros e livro-razão.
- Mantidos saldos e extratos Cena/Card independentes.
- Nova migration 0013.


## v0.2.7 — Correções de interface
- Sidebar minimizada como coluna flutuante centralizada; conteúdo principal não é comprimido.
- Dock do personagem limitado a Personagens e Fichas e Inventário.
- Formulários de cadastro/gestão dos módulos listados iniciam ocultos e são acionados por botões.
- Editor principal do Hylex World inicia recolhido.


## v0.3.1 — HAREX BANK
- Folha diária idempotente, cargos remunerados, fechamento oficial para WhatsApp e extratos por período com cópia.
- Migration 0015 adiciona tabelas da folha, snapshots e chave de origem para ledger.


## v0.3.2 — Correção do HAREX BANK e Biblioteca de Regras
- Corrigida a leitura do identificador de formulários em toda a camada de formulários, usando o atributo HTML `id` em vez da propriedade nomeada do formulário; isso evita `form.id.includes is not a function` e falhas de submissão em formulários com campos chamados `id`.
- Reorganizada a área Regras e Instruções como biblioteca de categorias navegáveis e páginas explicativas.
- Categorias iniciais: Atributos, Cards, Combate, Personagens, Economia, Itens e Inventário, Missões e Eventos, Crafting e Comunidade.
- Mestre e usuários com cargo funcional Conselheiro atribuído no HAREX BANK podem criar/editar/excluir categorias e páginas; a permissão de Conselheiro não concede administração geral da plataforma.
- Adicionados endpoints de edição e exclusão de páginas e categorias e migration 0016.
