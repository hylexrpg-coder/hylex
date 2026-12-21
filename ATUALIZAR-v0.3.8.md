# Hylex Verse v0.3.8 — Biomas procedurais

## O que mudou
- O gerador de mundos agora cria biomas automaticamente nas massas territoriais e nos submapas.
- Na criação do mundo, escolha a diversidade: **Natural**, **Variada** ou **Fantástica**.
- A prévia apresenta as zonas macro de biomas; os submapas apresentam mosaicos mais detalhados.
- Cada bioma guarda família, subtipo, clima, escala ecológica, escala da vegetação e fauna, intensidade mágica, perigo, fertilidade, flora, fauna, recursos e características.
- Os Mestres podem consultar os dados completos e criar, editar ou remover biomas. A geometria de novas zonas é calculada automaticamente dentro do território selecionado.
- Visibilidade: **Público**, **Sinais visíveis**, **Oculto** e **Secreto**. Registros Ocultos e Secretos não são enviados pela API a jogadores. Registros sinalizados mostram apenas uma pista genérica e podem revelar o nível de perigo configurado, sem revelar a natureza do bioma. O preset do Domínio rúnico subterrâneo força a visibilidade secreta para evitar exposição acidental.
- Mapas que já existiam na v0.3.7 podem receber biomas pelo botão **Gerar biomas**. O processo preenche somente territórios ainda sem biomas e preserva os registros existentes.

## Banco de dados — migration 0019
Esta versão adiciona a tabela `world_map_biomes`. Antes de publicar o Worker atualizado, execute uma única vez o arquivo `migrations/0019_world_map_biomes.sql` no Console do D1, depois de confirmar que a migration 0018 já foi aplicada.

1. Faça um backup do banco D1.
2. Abra Cloudflare → D1 → seu banco → Console.
3. Copie todo o conteúdo de `migrations/0019_world_map_biomes.sql` e execute uma única vez.
4. Publique o projeto completo desta versão.
5. Abra o Hylex Verse e confira o diagnóstico do banco.

Não execute a migration 0019 novamente se ela já tiver sido aplicada. Se ainda houver migrations anteriores pendentes, aplique-as na ordem numérica antes da 0019.

## Aplicar biomas em mundos antigos
1. Entre em **Mundo e Mapas** como Mestre.
2. Abra o mundo ou um submapa.
3. Se houver territórios sem biomas, escolha a diversidade e clique em **Gerar biomas**.
4. O sistema ignora territórios que já possuem biomas. Para visualizar o nível detalhado, abra os submapas correspondentes.

## Limites desta entrega
Esta versão cria e administra a camada ecológica e seus dados estruturados. Ela ainda não cria civilizações completas, população, cidades, comportamento de criaturas, chefes com personalidade, ciclos de reprodução, missões de exploração ou testes de observação. Esses sistemas permanecem para a etapa seguinte. O bioma Domínio rúnico subterrâneo é um registro secreto de ambiente/possibilidade; não cria automaticamente anões, cidades subterrâneas ou redes de teleporte.

## Arquivo
`hylex-verse-rpg-manager-v0.3.8.zip` contém o projeto completo. Preserve seu `wrangler.toml`, `database_id`, secrets e bindings reais ao atualizar.
