# Etapa 7 — Cidades e Assentamentos

## Objetivo
Consolidar assentamentos como pontos geográficos editáveis do Hylex Maps, conectados ao território e à civilização correspondente.

## Implementado
- Cadastro aceita coordenadas normalizadas X/Y opcionais (0 a 1). Sem coordenadas explícitas, a posição continua sendo gerada deterministicamente dentro do território.
- O servidor valida a geometria do território antes de posicionar o assentamento.
- Coordenadas explícitas precisam ser numéricas, estar no intervalo normalizado e cair dentro do polígono territorial; coordenadas parciais ou fora do território são rejeitadas.
- Edição permite alterar o território, a civilização vinculada e as coordenadas do assentamento.
- Toda alteração de posição e vínculo territorial é validada no servidor e registrada na auditoria com valores anteriores e posteriores.
- Os assentamentos continuam sendo agregados à camada de marcadores do mapa, preservando sua representação no explorador 2D/3D existente.
- Os formulários mostram a posição normalizada e mantêm os campos narrativos, populacionais, de infraestrutura, prosperidade e visibilidade.

## Compatibilidade e persistência
- Reutiliza a tabela existente `world_settlements`; não cria tabela nem coluna nova.
- Não requer migration.
- IDs de assentamentos são preservados nas edições, mantendo relações com civilizações, redes rúnicas, biomas e outras camadas.
- As regras de visibilidade existentes permanecem inalteradas.

## Validação realizada
- Contratos estáticos adicionados em `tests/world-settlement-editor.test.cjs` e incluídos em `npm run test:static`.
- Inspeção de sintaxe e execução dos testes Node ficam pendentes de execução no ambiente do projeto.
- Testes D1, API integrada e inspeção visual do mapa ficam reservados à validação final do roadmap, conforme o fluxo combinado.

## Fora do escopo desta etapa
- Geração urbana procedural detalhada de ruas, quarteirões e edifícios.
- Editor visual de arrastar/soltar assentamentos no globo; nesta entrega, o Mestre pode informar coordenadas geográficas normalizadas e o servidor garante a contenção territorial.
- BioMend permanece na Etapa 8.
