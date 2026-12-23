# Validação — Etapa 5 (v0.20.0)

## Inspeções estáticas registradas
- Rota de prévia exige papel de Mestre, valida o payload e persiste hash/configuração/revisões.
- Hash do payload preparado é calculado antes da validação que normaliza/adiciona dados derivados.
- Rota de aprovação exige prévia pertencente ao usuário, pendente e não expirada.
- A aprovação compara o hash e reivindica a prévia com atualização condicional de estado.
- O sucesso da gravação marca a prévia como aprovada e associa o mapa criado.
- A rota DELETE só descarta prévias pendentes do próprio Mestre.
- O Worker e o servidor normalizam as mesmas revisões e incluem a revisão no manifesto.
- A UI mantém a seed principal, calcula cascata de dependências e invalida a chave de cache conforme as revisões.
- Migration adiciona apenas a tabela de prévias e índices.

## Testes adicionados
- `tests/world-generation-preview.test.cjs`: contrato de prévia, aprovação, descarte, integridade, expiração e integração da regeneração modular.
- `tests/world-module-seeds.test.cjs`: ampliado para revisões independentes e paridade servidor/Worker.
- `npm run test:static` inclui os dois contratos.

## Não executado
- A suíte Node não foi executada.
- Não houve chamadas reais ao D1, criação de mundo ou teste ponta a ponta.
- Não houve validação visual do mapa ou dos controles.
- Não interpretar inspeção estática como aprovação runtime.
