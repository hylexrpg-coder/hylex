# Atualização Hylex Verse RPG Manager — v0.16.2

## O que mudou

- A exclusão de um mapa remove toda a ramificação de submapas e dados vinculados.
- Uma reserva ativa de outro Mestre em qualquer mapa da ramificação impede a exclusão.
- A exclusão e o evento de auditoria são confirmados juntos.
- O Mestre pode excluir o mapa aberto pela interface; é necessário digitar `EXCLUIR <nome do mapa>` para confirmar.
- Mensagens de geração deixam explícito que a preparação local não equivale ao salvamento; o progresso local não regride nem informa 100% antes da confirmação do servidor.
- Cache do app/estilos/Worker atualizado.
- Contrato de dados preparado para a engine 3D.
- Interface identifica corretamente o globo existente como projeção ortográfica, sem anunciar uma engine 3D ainda não implementada.

## Migrations

Nenhuma migration nova. O usuário já confirmou a execução das migrations entregues anteriormente até `0028`.

## Aplicação

Substitua os arquivos pelo conteúdo deste ZIP conforme o fluxo de publicação do projeto. Após publicar, valide a exclusão usando um mundo de teste com pelo menos um nível de submapas.
