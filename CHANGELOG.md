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
