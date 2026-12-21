# Hylex Verse v0.4.0 — Parte 4: economia, ecologia, exploração e recompensas

Esta versão parte do projeto completo v0.3.9 e conclui a Parte 4 do Hylex World.

## Funcionalidades

- Economia regional: prosperidade, segurança alimentar, recursos, infraestrutura, comércio, criminalidade, estabilidade, pressão populacional e modificador de preços.
- Recursos por território/bioma: abundância, estoque, capacidade máxima, regeneração diária, dificuldade de coleta, valor e visibilidade. Mestres podem gerar recursos a partir dos biomas, cadastrar, editar e remover recursos.
- Coleta de recursos: o jogador seleciona a própria ficha de Cena; o servidor busca os atributos reais. Minério/madeira/cristal usam Força, recursos arcanos usam Inteligência e os demais usam Percepção. O resultado de d100 é informado no formulário conforme a rolagem utilizada na mesa. A coleta atualiza estoque e inventário.
- Ecologia: perfis por espécie com população estimada, comportamento, habitat, dieta, domesticação, reprodução e tendência. O Mestre pode gerar os perfis a partir da fauna dos biomas.
- Ciclo ecológico manual: o Mestre escolhe de 1 a 365 dias. A simulação calcula variação populacional com base em fertilidade, segurança alimentar, estoque de alimento/água/ervas e taxa de reprodução. Cada ciclo é gravado no histórico. Não há avanço automático de calendário nesta versão.
- Encontros: registro de encontros de criaturas, chefes, sociais, ambientais e descobertas; Mestres podem registrar vitória, retirada, acordo ou falha, selecionar personagem e vincular recompensa. A resolução narrativa/combatente permanece sob controle do Mestre; esta versão não substitui o sistema de combate de cenas.
- Recompensas: por entidade, território ou descoberta. Itens/recursos entram no inventário de Cena e moedas na carteira de Fichas. Condições JSON aceitam `min_attributes`, `required_discovery_ids`, `required_items` e `min_encounter_difficulty`.
- Recompensas não repetíveis possuem reserva única por personagem. Se uma tentativa de entrega falhar tecnicamente, a reserva é revogada para permitir nova tentativa.
- Recompensas dos tipos `unlock` e `custom` ficam registradas como pendentes para tratamento do Mestre; integração genérica com desbloqueios específicos ainda não está concluída.
- Jogadores só recebem entidades, recursos, encontros e descobertas que estejam públicos/sinalizados ou já revelados. O histórico ecológico e notas privadas ficam restritos aos Mestres.

## Migration D1 — obrigatória

Aplique `migrations/0021_world_economy_ecology_exploration.sql` uma única vez, após confirmar que a migration `0020_world_civilizations_secrets_entities.sql` já foi aplicada.

A migration cria: `world_region_economy`, `world_resources`, `world_resource_harvests`, `world_ecology_profiles`, `world_rewards`, `world_encounters`, `world_reward_claims`, `world_exploration_attempts` e `world_ecology_history`.

Não execute a migration 0021 mais de uma vez. Em uma instalação antiga, aplique primeiro todas as migrations pendentes em ordem numérica.

## Publicação do projeto

1. Extraia `hylex-verse-rpg-manager-v0.4.0.zip`.
2. Atualize o repositório GitHub quando terminar as etapas planejadas.
3. Preserve o `wrangler.toml` real, database_id, secrets, binding R2 `MEDIA` e variáveis da sua instalação. Não substitua configurações reais por exemplos do pacote.
4. Execute a migration 0021 no D1 e publique o Worker/arquivos conforme o procedimento já utilizado.
5. Entre como Mestre, abra Mundo e Mapas, selecione um mapa e use as ações para gerar economia/recursos e perfis ecológicos. Depois, avance os ciclos manualmente para simular regeneração e população.

## Limites desta versão

- O resultado de d100 é inserido no painel com base na rolagem feita na mesa; a rolagem não é gerada automaticamente pelo servidor.
- O ciclo econômico e ecológico é avançado manualmente pelo Mestre. A automação por calendário real/da campanha pertence à futura simulação temporal.
- O índice de preço regional é calculado e mostrado no atlas, mas ainda não altera automaticamente preços de lojas ou transações existentes.
- Os perfis definem comportamento e tendência ecológica; deslocamento autônomo de criaturas, caça, combate e migração física no mapa ainda não são simulados nesta versão.
- Encontros são registrados e resolvidos administrativamente; não substituem a resolução de combate já utilizada nas cenas.
- Recompensas `unlock` e `custom` são registradas como pendentes; itens e moedas têm entrega integrada.
- Recursos e recompensas são arquivados, não apagados fisicamente, para preservar histórico de coletas e recebimentos.
- A validação desta entrega foi local, incluindo migrations e testes de integridade em SQLite. O D1 de produção ainda precisa receber a migration para validar o deploy real.
