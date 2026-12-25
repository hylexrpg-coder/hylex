# Status — Etapa 5: Prévia, Aprovação e Regeneração (v0.20.0)

**Implementação remota: concluída.**

## Entregue
- Prévia persistida e vinculada ao Mestre, com hash SHA-256, validade de 30 minutos e estado de ciclo de vida.
- Aprovação explícita para criação do mundo; envio direto sem prévia aprovada é recusado.
- Proteção contra reutilização e concorrência por reivindicação condicional da prévia.
- Descarte explícito de prévias pendentes.
- Revisões determinísticas por módulo, sem alterar a seed principal.
- Regeneração de módulo com cascata automática para os módulos dependentes.
- Interface responsiva para revisar, regenerar e descartar antes de aprovar.
- Teste estático dedicado incluído em `npm run test:static`.

## Migration
Adicionar `migrations/0029_world_generation_previews.sql` ao conjunto de migrations para execução somente após o fechamento do roadmap.

## Validação
Inspeção estática dos fluxos e integração de código realizada. Testes Node, geração real, persistência D1 e validação visual não foram executados nesta etapa; ficam reservados ao encerramento integrado.

## Publicação
Sem merge em `main`, sem deploy e sem publicação.
