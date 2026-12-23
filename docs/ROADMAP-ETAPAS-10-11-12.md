# Hylex Maps — Roadmap final das Etapas 10, 11 e 12

## Etapa 10 — Validação técnica remota (encerrada)

Objetivo: concluir todas as verificações que podem ser feitas remotamente, sem exigir qualquer ação do usuário e sem confundir inspeção de código com execução real da aplicação.

Escopo remoto concluído:
- Revisão do script `test:static` e confirmação de que os 11 testes CJS estão incluídos.
- Verificação sintática isolada em V8 do servidor (após normalização apenas da sintaxe ESM para o parser), frontend, Worker e dos 11 arquivos de teste.
- Verificação dos presets de densidade e dos campos de clima sazonal no servidor/Worker.
- Revisão das correções de coordenadas geográficas normalizadas e do regex de densidade do globo.
- Registro das evidências e das limitações no relatório de encerramento.

Limites transferidos para a Etapa 12:
- Execução de `npm run test:static` com Node nativo e investigação definitiva do teste sazonal do Worker.
- Aplicação/execução de migrations e qualquer operação de banco D1.
- Testes de integração de APIs, persistência, concorrência, expiração e retomada.
- Execução no navegador e inspeção visual real de 2D, D3, WebGL, gestos, tela cheia, zoom, relevo, texturas, overlays e fallback.

Critério de saída da Etapa 10: verificações remotas concluídas, correções conhecidas desta etapa registradas e todas as validações que exigem ambiente local explicitamente transferidas para a Etapa 12. A Etapa 10 não declara aprovação de runtime, D1 ou visual que não foi executada.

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

Objetivo: concentrar todas as ações que dependem do usuário ou do ambiente local, incluindo a aplicação das migrations acumuladas e a validação real da aplicação.

A Etapa 12 começa quando o usuário estiver em casa e atualizar o projeto para a branch de entrega acordada. Até lá, não solicitar que o usuário execute comandos, scripts, instalações, configurações, migrations ou verificações locais.

Sequência:
1. Confirmar branch, versão e commit recebidos.
2. Conferir backup/ambiente de destino e identificar exatamente quais migrations ainda não foram aplicadas.
3. Aplicar as migrations acumuladas na ordem, primeiro em ambiente de teste e depois no ambiente definitivo autorizado.
4. Executar `npm run test:static` com Node nativo e os testes de integração.
5. Validar APIs, Workers, persistência D1, concorrência, expiração e retomada de jobs.
6. Abrir a aplicação e percorrer os fluxos completos como Mestre e jogador.
7. Inspecionar mapa 2D, globo, zoom, relevo, texturas, camadas, edição, prévia, geração, clima, biomas, BioMend, povos e civilizações.
8. Corrigir regressões encontradas e repetir os testes afetados.
9. Entregar pacote ZIP final, lista de migrations efetivamente aplicadas e relatório de validação.

A Etapa 12 não autoriza por si só merge, alteração de `main`, publicação ou deploy. Essas ações exigem autorização explícita do usuário.

## Regras permanentes de execução

- Trabalhar uma etapa por vez.
- Entregar ZIP atualizado nas entregas de implementação.
- Nenhuma ação local do usuário e nenhuma migration antes da Etapa 12.
- Não realizar merge, deploy, publicar ou modificar `main` sem autorização explícita.
- Não disparar GitHub Actions/workflows.
- Distinguir claramente verificações estáticas, testes isolados, Node nativo, D1, navegador e inspeção visual.
- Preservar dados existentes, IDs, visibilidade e separação de permissões.
