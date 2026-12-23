# Atualização Hylex Verse RPG Manager — v0.16.3

## O que mudou

- Exclusão de mapa e descendentes protegida contra reservas concorrentes dentro da transação D1.
- O registro de auditoria só é criado se a exclusão remover mapas.
- Teste de regressão ampliado para bloqueios, cascatas, auditoria e integridade das chaves estrangeiras.
- Progresso do Worker corrigido para avançar monotonicamente e não declarar 100% antes da validação/salvamento no servidor.
- O modo atual é identificado como “Globo ortográfico”; não é uma engine 3D real.
- Contrato de dados e auditoria da fundação mantidos para a reconstrução futura.

## Migrations

Nenhuma migration nova. O usuário já confirmou a execução das migrations entregues anteriormente até `0028`.

## Aplicação e smoke test

Substitua os arquivos pelo conteúdo deste ZIP conforme o fluxo normal de publicação. Em seguida, teste a exclusão usando um mundo descartável com submapas. Verifique também que uma reserva ativa de outro Mestre bloqueia a exclusão. Não use um mundo de produção com conteúdo importante no primeiro teste.
