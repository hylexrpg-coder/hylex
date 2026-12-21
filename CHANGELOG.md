# Changelog

## v0.3.5
- Refeito o diretório de personagens do Modo Cena em uma galeria responsiva de cards visuais.
- Imagem como fundo do card, com gradiente inferior, título, nome e classificação sobrepostos.
- Status no canto superior direito e ações compactas para perfil, cópia e inventário.
- Atributos, privacidade e ferramentas administrativas permanecem disponíveis em uma seção expansível.

# Changelog — v0.3.4

## Gedo, Ficheiro, organizações e auditoria
- Fluxo de pedidos de ficha Card com limite de três solicitações por conta/dia, referência obrigatória e acompanhamento de status.
- Ficheiro administra a fila, publica fichas com preço, analisa pedidos de acesso e libera acesso temporário até o fim do dia de Brasília.
- Gedo assume pedidos, entrega Cards vinculados às fichas e só então ocorre a cobrança do comprador e o pagamento por tarefa configurado pelo Mestre.
- Cobranças e recompensas usam transações de carteira com chave idempotente; saldo insuficiente impede a entrega e a cobrança.
- Biblioteca independente de fichas do Modo Cena, com atributos estruturados, observações, tags, personagens vinculados, imagem, preço, edição, despublicação e histórico.
- Líderes e Vice-líderes podem administrar equipes da modalidade/organização vinculada; times Cena/Card são separados e aceitam líder, vice-líder e membros.
- Edição completa de cargos e permissões; mudanças, atribuições, remoções e exclusões são registradas na Auditoria.
- Recompensas de Ficheiro (Cena/Card) e Gedo configuráveis pelo Mestre, iniciando em zero para evitar valores presumidos.
- Migration `0018_gedo_scene_sheets_teams.sql`; diagnóstico D1 atualizado.

## Atualização
Execute a migration 0018 uma única vez, depois da 0017. Veja `ATUALIZAR-v0.3.4.md`.
