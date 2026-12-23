# Atualização — Etapa 7 (v0.22.0)

Branch de implementação: `feat/etapa-7-cities-settlements`

## Alterações
- Assentamentos podem receber coordenadas X/Y opcionais no cadastro.
- Posição automática continua sendo gerada dentro do território.
- Posições manuais e alterações são verificadas contra o polígono territorial.
- Edição permite mudar território, civilização e coordenadas.
- Auditoria registra o antes/depois dos vínculos geográficos.

## Banco de dados
**Migrations novas: nenhuma.** A Etapa 7 utiliza a estrutura existente de `world_settlements`.

A migration `0029_world_generation_previews.sql` da Etapa 5 continua pendente para a validação final do roadmap; não é uma migration da Etapa 7.

## Verificação
O teste de contrato estático foi adicionado ao script `npm run test:static`. Execução Node, D1 e visual permanecem pendentes para a Etapa 10.
