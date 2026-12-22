# Atualização para v0.14.0 — Etapa 7

1. Faça backup do D1 antes de aplicar a atualização.
2. Substitua os arquivos do projeto pelos arquivos desta versão, preservando configurações e secrets do ambiente.
3. Aplique **uma única vez** `migrations/0027_world_special_regions.sql`, depois da migration `0026_world_cultural_regions.sql`.
4. Publique o Worker/Pages conforme seu fluxo habitual.
5. Abra um mundo no Hylex World e confira a seção **Regiões especiais**. Cadastre uma área de teste com polígono de pelo menos três pontos; confira o botão **Especiais** no mapa e no globo.

## Compatibilidade e dados
- Nenhuma migration anterior deve ser reaplicada se já estiver registrada.
- A nova tabela é aditiva; não altera nem regenera mundos, biomas, povos, civilizações ou áreas culturais existentes.
- O vínculo com território é opcional. A geometria da região especial é independente das fronteiras.
- Somente Mestres podem criar, editar ou excluir.

## Ordem de migrations
`0026_world_cultural_regions.sql` → `0027_world_special_regions.sql`.
