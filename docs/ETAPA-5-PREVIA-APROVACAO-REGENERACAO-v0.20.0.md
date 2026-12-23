# Etapa 5 — Prévia, Aprovação e Regeneração Modular

## Fluxo de geração
1. O navegador prepara a geração no Worker e envia o payload para validação.
2. O servidor valida a geração e cria uma prévia pendente, vinculada ao Mestre, com hash SHA-256 dos dados preparados e expiração de 30 minutos.
3. O Mestre pode revisar o mapa, regenerar um módulo ou descartar a prévia.
4. A regeneração incrementa a revisão do módulo escolhido e de todos os módulos dependentes, preservando a seed principal e as revisões dos módulos não afetados.
5. A aprovação exige o mesmo payload validado e o identificador da prévia pendente.
6. O servidor reivindica a prévia uma única vez, grava o mundo e marca a prévia como aprovada, vinculando o mundo criado.

## Revisões e dependências
- A derivação mantém o algoritmo base v1 e só acrescenta `revision:N` ao token quando a revisão é maior que zero; mundos e seeds existentes com revisão zero continuam determinísticos.
- O manifesto inclui a revisão corrente de cada módulo.
- O Worker e o servidor aplicam a mesma normalização de revisões.
- A interface expõe os módulos atualmente ligados à geração procedural: geologia, hidrologia, clima, continentes, territórios, regiões geográficas, biomas e assentamentos.
- A cascata segue o grafo completo do manifesto, incluindo módulos dependentes ainda não expostos como controles diretos.

## Segurança e persistência
- A tabela `world_generation_previews` guarda apenas metadados, configuração, revisões, hash e estado; não armazena o grande payload geográfico.
- Prévia é vinculada ao usuário, expira em 30 minutos e não pode ser aprovada duas vezes.
- O hash é calculado antes da normalização feita pelo validador, garantindo comparação com o payload original do Worker.
- A rota de aprovação valida hash, propriedade, estado e validade antes de iniciar a gravação.
- Descartar uma prévia não cria nem altera mapas.

## Banco
Migration necessária: `0029_world_generation_previews.sql`.
A migration cria a tabela de prévias e índices de proprietário/expiração. Nenhuma tabela existente é alterada.

## Limites conhecidos
- A regeneração recalcula o pipeline no Worker, mas só os módulos selecionados e seus dependentes recebem revisão nova; os módulos independentes mantêm suas seeds e resultados determinísticos.
- A aprovação cria um novo mundo. A regeneração seletiva de módulos de um mundo já persistido, com substituição transacional das entidades existentes, não faz parte desta entrega.
- A gravação do mundo mantém o pipeline anterior de lotes D1; a reivindicação da prévia evita aprovações concorrentes, mas uma falha durante os lotes pode deixar a prévia em estado `processing`, exigindo nova prévia. Não há rollback distribuído automático nesta etapa.
- Validação visual e ponta a ponta permanecem reservadas ao encerramento do roadmap.
