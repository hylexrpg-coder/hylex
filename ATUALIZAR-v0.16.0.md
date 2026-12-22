# Atualização Hylex Verse RPG Manager — v0.16.0

## Origem

Pacote completo construído sobre `hylex-verse-rpg-manager-v0.15.0.zip` (Etapa 8). Substitua os arquivos do projeto pelos arquivos desta versão, mantendo os segredos e bindings do ambiente.

## Migration obrigatória

Execute **uma única vez** no D1 de produção:

1. `migrations/0028_world_exploration_progress.sql`

A migration deve ser executada depois da `0027_world_special_regions.sql` e após todas as migrations anteriores (0001–0027). Não execute novamente se a tabela e os índices já existirem; o SQL usa `IF NOT EXISTS`, mas a ordem do histórico deve ser mantida.

## Publicação

1. Faça backup do D1 antes de atualizar.
2. Atualize os arquivos do projeto com o conteúdo integral do ZIP.
3. Aplique a migration 0028 no banco D1 correto.
4. Publique o Worker e os assets conforme o fluxo do seu projeto.
5. Abra um mundo e confira o painel **Sistemas vivos do mundo → Diário de exploração por personagem**.
6. Faça uma tentativa de exploração com um personagem de teste; confira o contador e o resultado no diário. Entre com outra conta para confirmar que o diário de jogador não expõe progresso de terceiros.
7. Como Mestre, confira a visão consolidada com personagem e jogador.

## Compatibilidade e preservação

- Não apague nem recrie `world_exploration_attempts`.
- A tabela nova resume progresso, sem substituir o histórico bruto existente.
- Mundos, personagens, descobertas, recompensas e tentativas antigas são preservados.
- Nenhuma migration de etapas anteriores deve ser revertida.

## Arquivos principais

- `migrations/0028_world_exploration_progress.sql`
- `src/index.js`
- `public/app.js`
- `README.md`
- `CHANGELOG.md`
