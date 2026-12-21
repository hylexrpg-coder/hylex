# Hylex Verse RPG Manager — v0.1.8

## Seletor de raças
- Adicionado carrossel de seleção racial em estilo coverflow no cadastro do personagem de Cena e na edição pelo Mestre.
- O card selecionado fica centralizado, maior, nítido e à frente; dois cards vizinhos aparecem menores, desfocados e ao fundo.
- Navegação por setas, clique nos cards laterais, arraste/toque horizontal e teclado (setas, Home e End).
- Catálogo inicial: Elfo, Elfo Negro, Gigante, Fera, Inseto, Humano, Anão, Construto, Espírito, Sobrenatural e Mítico.
- Raça, Sub-raça/Linhagem, Tipo de existência e Categoria de poder são dados separados.
- O seletor não concede atributos, habilidades ou poderes automaticamente.

## Barra lateral
- No desktop, minimizar remove a coluna e o painel de fundo, mantendo somente botões de ícones flutuantes.
- Fechar esconde também os ícones; o botão no cabeçalho permite reabrir.
- Os botões mantêm tooltip/título e continuam navegáveis.

## Banco de dados
- Migration 0006 adiciona `sub_race`, `race_type` e `power_category` em `scene_characters`.
- `/api/status` detecta a ausência das colunas e a tela de atualização do D1 oferece o SQL correspondente.

## Compatibilidade
- Não altera `wrangler.toml`.
- Não altera atributos iniciais, fórmulas ou balanceamento.
