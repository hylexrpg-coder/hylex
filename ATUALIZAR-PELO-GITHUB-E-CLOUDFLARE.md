# Atualização Hylex Verse v0.2.5

## O que muda
- Correção da geometria da barra lateral: no desktop, a navegação usa uma coluna Flex real com largura de 204 px expandida e 68 px minimizada. O conteúdo principal ocupa todo o espaço restante, sem transformações ou redução de escala. O botão do cabeçalho continua acessível quando a barra é recolhida ou fechada.
- Card e Cena são modos distintos no mesmo site, com navegação e atalhos próprios. O alternador atualiza o menu imediatamente, direciona à tela inicial do modo e mostra o estado de carregamento correspondente; respostas antigas não podem sobrescrever o modo recém-selecionado.
- Personagem e ficha de Cena é um diretório; formulários de criação/sub-raça/observação só aparecem quando acionados. O inventário abre diretamente no personagem escolhido.
- Temas Carmesim Abissal e Dark Grafite, com texto claro em superfícies escuras e campos escuros. A migration 0011 converte preferências antigas Violeta/Vermelho para Carmesim, preservando zoom e cor personalizada. A migration 0012 cria a biblioteca Card de fichas-base de habilidades e a associação de várias fichas a um Card.

## Etapas
1. Faça backup do D1.
2. No Console do D1 execute, nesta ordem, uma única vez `migrations/0011_theme_presets.sql` e depois `migrations/0012_card_skill_sheets.sql`, após confirmar que 0010 já foi aplicada.
3. Atualize os arquivos do projeto pelo GitHub usando o conteúdo deste ZIP.
4. Preserve seu `wrangler.toml`, `database_id`, secrets e binding R2 `MEDIA`.
5. Aguarde a publicação automática e abra o site com Ctrl+F5.

Não reexecute as migrations 0001–0010 nem reaplique 0011 ou 0012 depois de concluídas. Não é necessário alterar bucket, secrets ou configuração do Worker.

## Verificações
JavaScript do frontend e Worker, CSS e cadeia SQL foram verificados localmente. Isso não representa deploy real nem teste no navegador da sua conta; confirme após publicar.
