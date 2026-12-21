# Hylex Verse v0.3.9 — Civilizações, segredos e entidades vivas

Esta versão conclui a Parte 3 do Hylex World. Ela parte do projeto completo v0.3.8 e preserva as funcionalidades anteriores.

## O que foi adicionado

- Civilizações procedurais por território: povos, população estimada, governo, cultura e disposição.
- Assentamentos: cidades, vilas, ruínas, locais ocultos e cidades subterrâneas.
- Exemplo procedural de cidade superficial aparentemente abandonada que encobre uma civilização de anões subterrâneos.
- Redes rúnicas pareadas, com nós, posição no mapa, regras de acesso e requisitos de ativação.
- Entidades, criaturas e chefes com personalidade, comportamento, ameaça, ciclo e recompensas condicionais.
- Ciclo da Fênix em cinco etapas, com avanço manual pelo Mestre e registro em auditoria.
- Descobertas com posição, testes de observação/investigação/magia, condições, recompensas e referências de conteúdo a revelar.
- Visibilidade pública, sinalizada, oculta e secreta. A API entrega dados completos somente ao Mestre; jogadores recebem projeções limitadas. O zoom do mapa não revela segredos.
- Preenchimento procedural de mapas existentes sem duplicar regiões que já contenham civilizações, assentamentos, redes, entidades ou descobertas.

## Atualização do D1 — obrigatória

A v0.3.9 adiciona a migration:

`migrations/0020_world_civilizations_secrets_entities.sql`

Execute o conteúdo desse arquivo **uma única vez** no Console do Cloudflare D1, depois de confirmar que a migration `0019_world_map_biomes.sql` já foi aplicada.

A migration cria as tabelas:

- `world_civilizations`
- `world_settlements`
- `world_rune_networks`
- `world_rune_nodes`
- `world_entities`
- `world_discoveries`
- `world_discovery_records`

Não execute novamente se a migration 0020 já estiver aplicada. Se estiver atualizando um banco mais antigo, aplique primeiro as migrations pendentes anteriores, em ordem numérica.

## Atualização do código

1. Baixe e extraia `hylex-verse-rpg-manager-v0.3.9.zip`.
2. Use os arquivos extraídos para atualizar o repositório GitHub quando decidir publicar a versão final.
3. Preserve as configurações reais da sua instalação: `wrangler.toml`, `database_id`, secrets, bindings R2 (`MEDIA`) e demais variáveis de ambiente. Não substitua as credenciais ou IDs do seu ambiente por valores de exemplo.
4. Depois de publicar os arquivos e aplicar a migration, faça o deploy do Worker/Pages conforme o fluxo já utilizado no projeto.
5. Entre como Mestre e abra **Mundo e Mapas**. Abra um mundo gerado ou use a opção de preencher conteúdo procedural em mapas antigos.

## Notas de funcionamento

- Mapas novos passam a gerar civilizações, assentamentos, entidades e descobertas junto com biomas e divisões territoriais.
- Mapas antigos podem receber o conteúdo faltante pelo painel do Mestre; os registros existentes são preservados.
- O Mestre pode registrar sucesso, sucesso parcial, falha ou revelação autorizada em uma descoberta. Apenas sucesso ou revelação autorizada libera as referências vinculadas.
- O ciclo de vida pode ser avançado manualmente. A execução automática dos ciclos conforme a passagem do tempo ficará para o módulo de simulação temporal.
- A validação desta entrega foi feita localmente, incluindo execução sequencial das migrations 0001–0020 em SQLite, testes de semente/geração e integridade de chaves estrangeiras. O banco D1 real ainda precisa receber a migration para validar o deploy.
