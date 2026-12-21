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
