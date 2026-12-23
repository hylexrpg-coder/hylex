# Hylex Maps — Roadmap final das Etapas 10, 11 e 12

## Etapa 10 — Validação técnica

Objetivo: comprovar que a implementação existente funciona tecnicamente, sem confundir presença de código com execução real.

Escopo:
- Testes estáticos e suíte Node nativa.
- Integridade e ordem das migrations acumuladas.
- D1 em ambiente descartável/teste: schema, constraints, índices, transações e persistência.
- APIs e Workers: contratos, autenticação, autorização, isolamento por mapa, idempotência, concorrência, limites, erros e compatibilidade.
- Navegador: fluxo de geração, prévia, aprovação, descarte, regeneração, edição e retomada.
- Mapa 2D, globo D3/WebGL, câmera, rotação, zoom, tela cheia, gestos, overlays, fallback e limpeza de recursos.
- Registrar evidências, limitações e defeitos sem declarar como testado aquilo que não foi executado.

Critério de saída: nenhuma falha bloqueadora conhecida sem correção ou decisão explícita; testes nativos, banco de teste e inspeção visual registrados. A aplicação definitiva das migrations fica para a Etapa 12.

## Etapa 11 — Auditoria integral de requisitos versus código

Objetivo: comparar o que foi solicitado nas conversas do projeto com o comportamento efetivamente implementado em todo o repositório.

A auditoria não se limita aos arquivos criados nas Etapas 2–9. Deve percorrer frontend, backend, Worker, banco/migrations, contratos, estilos, documentação, testes, permissões e fluxos administrativos/públicos.

### Matriz obrigatória de auditoria

1. Experiência cartográfica: interação semelhante a mapas navegáveis, tela cheia, toque/gestos, pan, zoom, câmera e controles.
2. Globo: geometria esférica real, relevo, rotação, texturas, camadas, desempenho, fallback e limpeza.
3. Progressão de escala: densidades, escalas físicas, zoom progressivo, texturas e detalhe coerente com a geografia, sem simplesmente esticar uma textura única.
4. Geração: seeds determinísticas e independentes, módulos, dependências, repetibilidade, limites de execução e retomada.
5. Prévia e aprovação: propriedade, expiração, hash, aprovação única, descarte, regeneração e proteção contra payload desatualizado.
6. Geografia: planetas, continentes, ilhas, arquipélagos, territórios, regiões, hierarquia, polígonos, contenção e não sobreposição.
7. Edição: criação e alteração de continentes/territórios, vértices, câmera, bloqueios administrativos, auditoria e preservação de IDs.
8. Assentamentos: cidades, vilas e outros tipos, coordenadas, território, associações e apresentação por escala.
9. Clima e ambiente: temperatura anual/sazonal, hemisférios, precipitação, umidade, ventos, correntes oceânicas, relevo, biomas e métricas.
10. Ecossistemas e BioMend: compatibilidade ambiental, populações, recursos, diagnóstico, retomada, idempotência, recomendações e aprovação explícita.
11. Povos e raças: grupos indígenas, maiorias, minorias, diásporas, nômades, sazonais e isolados; independência de cidades, países e civilizações.
12. Cultura e civilizações: idiomas, crenças, tradições, alcance cultural, associação opcional e independência de soberania territorial.
13. Visibilidade e privacidade: público, oculto e secreto em todas as camadas, APIs, cartões, mapas, globo e payloads.
14. Segurança e integridade: papéis, autorização, escopo por mapa, validação de entrada, locks, auditoria, concorrência e limites.
15. Persistência e compatibilidade: migrations, schema legado, dados existentes, contratos entre app/servidor/Worker e comportamento de falha.
16. Interface e documentação: controles conectados a ações reais, estados vazios/erro/carregamento, acessibilidade básica, responsividade e instruções fiéis.

### Classificação de cada requisito

- **Conforme:** requisito comprovado no código e por teste/evidência adequada.
- **Parcial:** existe, mas cobre apenas parte do comportamento solicitado.
- **Ausente:** não há implementação correspondente.
- **Divergente:** o código faz algo diferente do combinado.
- **Não comprovado:** parece existir, mas não foi possível demonstrar funcionamento.

### Entrega da Etapa 11

- Inventário de arquivos e subsistemas auditados.
- Matriz requisito → arquivos/funções/rotas/tabelas → evidência → classificação.
- Lista de divergências, omissões, regressões e riscos, priorizados por severidade.
- Correção de todos os defeitos corrigíveis dentro do escopo, mantendo compatibilidade e sem apagar dados.
- Testes de regressão para cada correção.
- Relatório explícito do que não pôde ser comprovado e do que depende da Etapa 12.

A auditoria deve usar as conversas e decisões do projeto como fonte de requisitos; documentação antiga ou comentários do próprio código não substituem o que o usuário efetivamente pediu.

## Etapa 12 — Aplicação local e validação prática final

Objetivo: o usuário atualizar o projeto em seu ambiente, aplicar as migrations acumuladas e executar a validação real da aplicação.

A Etapa 12 começa quando o usuário estiver em casa e atualizar o projeto para a branch de entrega acordada.

Sequência:
1. Confirmar branch, versão e commit recebidos.
2. Conferir backup/ambiente de destino e identificar exatamente quais migrations ainda não foram aplicadas.
3. Aplicar as migrations acumuladas na ordem, em ambiente de teste primeiro e depois no ambiente definitivo autorizado.
4. Executar a suíte Node nativa e os testes de integração.
5. Validar APIs, Workers e persistência D1.
6. Abrir a aplicação e percorrer os fluxos completos como Mestre e jogador.
7. Inspecionar mapa 2D, globo, zoom, relevo, texturas, camadas, edição, prévia, geração, clima, biomas, BioMend, povos e civilizações.
8. Corrigir regressões encontradas e repetir os testes afetados.
9. Entregar pacote ZIP final, lista de migrations efetivamente aplicadas e relatório de validação.

A Etapa 12 não autoriza por si só merge, alteração de `main`, publicação ou deploy. Essas ações exigem autorização explícita do usuário.

## Regras permanentes de execução

- Trabalhar uma etapa por vez; não declarar etapa concluída com validações pendentes.
- Entregar ZIP atualizado nas entregas de implementação.
- Não executar migrations definitivas antes da Etapa 12.
- Não realizar merge, deploy, publicar ou modificar `main` sem autorização explícita.
- Não disparar GitHub Actions/workflows.
- Distinguir claramente verificações estáticas, testes isolados, Node nativo, D1, navegador e inspeção visual.
- Preservar dados existentes, IDs, visibilidade e separação de permissões.
