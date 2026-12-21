# Changelog — v0.1.7

## Gestão de participantes
- Mestre é participante com personagem próprio de Cena e Card, mantendo o papel administrativo.
- Diretório mostra a conta do próprio Mestre, marca o perfil atual e apresenta os dois personagens.
- Editor com abas Conta / Personagem de Cena / Personagem de Card.
- Edição de dados do perfil e nomes de personagens.
- Edição de atributos, barras, habilidades e inventário de Cena.
- Edição de cards adquiridos, card ativo, nome personalizado, atributos, habilidades e itens de Card.
- Ações destrutivas exigem confirmação e ficam auditadas.

## Usabilidade
- Diretório mais organizado, com busca e resumos.
- Atalhos da área do Mestre para abrir sua própria ficha de Cena, coleção de Card ou editor completo.
- Navegação lateral mantém Encontrar jogadores selecionado enquanto o editor está aberto.

## Regras e integridade
- Mestre incluído em novas temporadas da Arena; se uma temporada atual já existir sem ele, é incluído sem alterar as posições existentes.
- Nome personalizado do card exibido na Arena e no diretório.
- Preservação do estado do personagem ao editar outros campos.
- Checagem de tabelas essenciais e colunas do schema no endpoint de status/configuração.
