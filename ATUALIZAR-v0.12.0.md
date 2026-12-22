# Atualização Hylex Verse RPG Manager v0.12.0

## Arquivos

Substitua os arquivos do projeto pelo conteúdo deste ZIP, preservando os arquivos de ambiente e configurações próprias. Não substitua secrets, `database_id`, bindings ou variáveis específicas da sua instalação por valores de exemplo.

## D1 — migration necessária

Antes de publicar o Worker, confirme o banco D1 correto e aplique somente se ainda não estiverem registradas como executadas:

```bash
npx wrangler d1 migrations list <NOME_DO_BANCO>
npx wrangler d1 migrations apply <NOME_DO_BANCO> --remote
```

A migration nova desta versão é:

- `0025_world_population_distribution.sql`

Ela depende da estrutura de mundos/civilizações existente e deve vir depois da `0024_repair_missing_world_admin_tables.sql`. Se 0024 já estiver aplicada, não a execute novamente.

## Publicação

1. Faça backup do D1 e do projeto atual.
2. Confirme o `database_id` e o ambiente de produção no `wrangler.toml`.
3. Aplique a migration 0025 no D1 correto.
4. Publique o Worker e os assets estáticos do projeto.
5. Abra `/api/status` e confirme que `world_population_regions` não aparece em tabelas pendentes.
6. Abra um mundo no Hylex Maps e confira a camada `Povos`; mundos antigos não recebem grupos automaticamente.
7. Para mundos antigos, use `Gerar conteúdo deste mapa` nos territórios ainda vazios ou cadastre grupos manualmente na seção Vida e conhecimento do mundo.

## Preservação

Nenhum mundo existente é apagado ou regenerado. A migration cria apenas a tabela e índices da nova camada. A geração de conteúdo ignora territórios que já possuem lore, conforme o fluxo anterior.

## Limites

Esta entrega não publica automaticamente no GitHub/Cloudflare. A validação D1 remota precisa ser feita no ambiente real após a migration.
