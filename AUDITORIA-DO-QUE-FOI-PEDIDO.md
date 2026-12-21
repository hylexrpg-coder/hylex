# Auditoria — v0.2.5

## Implementado no código
- Modos Cena e Card com menus, rotas, atalhos e bancos independentes. A mudança de modo atualiza a navegação imediatamente.
- Diretório de personagens de Cena como primeira tela; cadastro e operações auxiliares sob demanda.
- Habilidades de Cena continuam vinculadas a personagens em `scene_character_abilities`.
- Biblioteca Card independente em `card_skill_sheets`, com associação de uma ou mais fichas-base a cada entrada do catálogo em `card_catalog_skill_sheets`.
- Sidebar desktop em Flex: 204 px expandida, 68 px minimizada; ocultar libera toda a largura principal; botão superior reabre.
- Sidebar móvel como gaveta lateral.
- Tema padrão Carmesim Abissal e alternativa Dark Grafite; paleta e texto ajustados para superfícies escuras.
- Cálculo de contraste para texto do botão principal e ajuste de superfície quando o accent cai em faixa intermediária.
- Cache GET de curta duração, deduplicação de requisições e proteção contra respostas antigas.

## Migrations novas
- `0011_theme_presets.sql`: atualiza os temas aceitos em `user_preferences`, preservando preferências e convertendo temas legados Violeta/Vermelho para Carmesim Abissal.
- `0012_card_skill_sheets.sql`: cria biblioteca reutilizável e tabela de relacionamento entre fichas-base e Cards.

## Verificações locais
- JavaScript do frontend e Worker passou em `node --check`.
- CSS analisado sem erros de parsing.
- Sequência SQL 0001–0012 aplicada em SQLite local, com teste de criação e associação de uma ficha-base a um Card e `PRAGMA foreign_key_check` sem ocorrências.
- Layout desktop conferido em Chromium: 204 px expandida, 68 px minimizada, conteúdo principal com o restante da largura e 100% quando a sidebar fica oculta.

## Ainda depende da conta Cloudflare
- Aplicar as migrations no D1 real, uma única vez em ordem.
- Publicar o código pelo GitHub / Cloudflare e testar login, permissões, uploads R2 e dados reais.
- Nenhum deploy foi realizado por esta entrega.
