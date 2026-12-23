# Auditoria Hylex Maps — Etapa 1 (checkpoint v0.16.1)

**Status: EM ANDAMENTO — auditoria inicial concluída; correções de fundação e validações adicionais pendentes.**

Base examinada: `hylex-verse-rpg-manager-v0.16.0.zip` (907.000 bytes), incluindo `public/app.js`, `public/world-generator.worker.js`, `src/index.js`, migrations, documentação e testes.

## 1. Arquitetura visual atual

- O mapa principal é desenhado em `<canvas>` com `getContext('2d')`.
- O globo usa D3.js 7.9.2 e `geoOrthographic()` como projeção.
- A função `drawGlobe()` desenha a esfera, os continentes e as camadas no Canvas 2D.
- `drawGlobeRelief()` calcula uma malha de amostras e desloca pontos projetados radialmente no canvas. Isso é um efeito de relevo projetado, não uma malha de terreno 3D renderizada por GPU.
- Não há integração de Three.js, WebGLRenderer, geometria esférica 3D ou câmera orbital em perspectiva nesta versão.
- A rotação vertical do globo altera a rotação da projeção, mas não permite observar a superfície com uma câmera inclinada em perspectiva.

**Conclusão:** a reclamação de que o globo não é realmente 3D está confirmada pelo código. A próxima fundação visual deve substituir a renderização do globo por uma cena 3D real, preservando os dados geográficos existentes.

## 2. Zoom e navegação

- O mapa plano limita `view.zoom` a 160 (16.000%).
- O globo limita `view.globeScale` a 4.2 (420%); no gesto de pinça, há outro limite de 2.6.
- O globo aumenta o raio do desenho da esfera, mas não aproxima uma câmera de uma superfície 3D.
- O canvas tem eventos de ponteiro, arraste, pinça e roda; a navegação atual é implementada sobre o Canvas 2D.

**Conclusão:** o limite de 420% no globo está explícito no código e é incompatível com a exploração planetária detalhada pretendida. Na arquitetura 3D, o zoom deverá ser baseado em distância de câmera e níveis de detalhe, não em porcentagem fixa.

## 3. Relevo, rios e texturas

- O gerador persiste dados físicos codificados em grades, incluindo elevação, umidade e temperatura.
- Os testes de geometria confirmam que as feições físicas persistidas são reutilizadas no renderizador.
- A visualização atual do relevo no globo é uma aproximação em células quadrangulares sobre o Canvas 2D; não há deslocamento real de vértices de uma malha 3D.
- O mapa plano usa uma textura procedural em canvas e níveis de textura por zoom; isso não equivale a LOD de geometria e textura em uma esfera 3D.
- Os rios têm dados de geração, mas a qualidade visual e a continuidade precisam ser verificadas em navegador com exemplos reais de mundos salvos.

**Conclusão:** os dados físicos já são uma base aproveitável, mas o renderizador atual não os transforma em terreno 3D verdadeiro. A auditoria visual dos rios e das texturas permanece pendente.

## 4. Cores roxas, marcadores e legenda

- Regiões especiais possuem uma paleta por tipo. Há tipos explicitamente roxos/lilases, incluindo `cursed`, `dimensional_overlap`, `anomaly` e `other`.
- Descobertas também usam marcador lilás (`#c4a0ff`).
- A legenda fixa do explorador mostra somente cidades, rios e relevo.
- As camadas de biomas, regiões especiais, povos, descobertas e outros marcadores não possuem uma legenda contextual completa no explorador.

**Conclusão:** há fontes distintas de elementos roxos e a legenda não explica todas as camadas. A correção deverá identificar cada camada, fornecer legenda contextual e permitir ligar/desligar camadas sem depender de cores ambíguas.

## 5. Geração, progresso e persistência

- O worker `public/world-generator.worker.js` envia oito etapas de progresso e uma mensagem `done`.
- Ao receber `done`, a interface exibe 96% e o texto “Planeta completo · pronto para validação e salvamento”; em seguida, a requisição de gravação ainda precisa ocorrer no servidor.
- A interface mostra 99% durante a validação e o salvamento pela API.
- O toast final só ocorre após a resposta da API. Mesmo assim, a mensagem de 96% pode ser interpretada como conclusão do processo inteiro, embora signifique somente que a geração local terminou.
- O gerador atual trabalha com uma seed principal para a geração completa. Não existe ainda um registro persistente de seeds/revisões independentes por módulo, nem fluxo geral de prévia/aprovação/regeneração seletiva.
- A prévia e o salvamento reutilizam o mesmo resultado preparado, o que é positivo para consistência.

**Conclusão:** separar explicitamente os estados `gerando`, `validando`, `salvando`, `concluído` e `falhou`. O modelo de geração modular com seeds derivadas e revisões independentes ainda precisa ser projetado e implementado.

## 6. Gerenciamento de mapas

- A API possui rota `DELETE /api/world/maps/:id` restrita ao Mestre.
- Na interface examinada, não foi encontrado um controle visível de exclusão do mapa principal no atlas.
- A exclusão deve ser revisada quanto a descendentes, dados associados, cascatas e confirmação; não se deve assumir que apagar apenas a linha do mapa resolve todos os vínculos.

**Conclusão:** a exclusão existe no backend, mas a ação de interface não está exposta no fluxo principal. A auditoria de integridade referencial e política de exclusão ainda precisa ser concluída.

## 7. Banco de dados e migrations

- O pacote contém migrations numeradas de `0001` a `0028`.
- O usuário confirmou que executou todas as migrations fornecidas até este momento, incluindo a 0028.
- Este checkpoint não adiciona migration.
- Não foi feita conexão ao D1 remoto; portanto, a execução remota não foi verificada independentemente. Para o desenvolvimento, o estado informado pelo usuário será tratado como aplicado.

## 8. Testes executados neste checkpoint

Passaram:
- `node --check src/index.js`
- `node --check public/app.js`
- `node --check public/world-generator.worker.js`
- `node tests/world-engine-worker.test.cjs`
- `node tests/world-map-geometry.test.cjs`
- `python3 tests/world-exploration-progress.test.py`
- `python3 tests/world-special-regions.test.py`
- `unzip -t` do pacote-base.

Pendente:
- `node tests/world-generation.test.cjs` excedeu o limite de tempo usado nesta execução e não foi considerado aprovado.
- Teste visual em navegador real e em dispositivo móvel.
- Verificação no D1 remoto.
- Auditoria aprofundada de exclusão/cascata e de todos os estados de geração.

## 9. Próximas tarefas da Etapa 1

1. Completar a auditoria do fluxo de exclusão e integridade das relações.
2. Completar a auditoria de geração, estados assíncronos e mensagens exibidas ao usuário.
3. Definir contratos de dados que permitam trocar o renderizador sem perder o modelo geográfico.
4. Registrar baseline dos testes e limitações de ambiente.
5. Só então aplicar as correções de fundação aprovadas e validar novamente.

**Não avançar para a Etapa 2 enquanto a Etapa 1 não estiver concluída.**


## Fechamento da auditoria — v0.16.2

### Integridade da hierarquia e exclusão

- Confirmado: `world_maps.parent_id` utiliza `ON DELETE SET NULL`, enquanto dados associados a `map_id` utilizam majoritariamente `ON DELETE CASCADE`. A exclusão isolada de um mapa pai poderia deixar mapas subordinados órfãos no atlas.
- A rota DELETE foi corrigida para localizar e excluir recursivamente toda a árvore a partir do mapa selecionado. A CTE usa `UNION` para impedir que ciclos acidentais causem recursão infinita.
- Reservas de edição ativas em qualquer descendente bloqueiam a exclusão quando pertencem a outro Mestre.
- Reservas próprias/expiradas ligadas à árvore são limpas junto com a remoção; reservas ativas de outros Mestres bloqueiam a operação.
- A remoção da árvore e o registro imutável em `audit_logs` são enviados juntos em um único `DB.batch`.
- A API agora retorna 404 para um mapa inexistente e devolve a quantidade e os nomes dos mapas removidos.
- Foi adicionada uma ação de exclusão à interface do Mestre, com confirmação digitada pelo nome do mapa.
- A estrutura completa das migrations 0001–0028 foi carregada em SQLite com chaves estrangeiras habilitadas. Um teste de regressão confirmou a exclusão da hierarquia com cascatas de regiões, civilizações, guerras e frentes, preservando mundos independentes e sem violações de FK.

### Geração e estados assíncronos

- O Worker emite oito etapas de preparação local; a mensagem `done` significa que os dados foram preparados no navegador, não que foram persistidos.
- A API valida o pacote preparado e grava o mundo em lotes D1 de até 80 instruções, aguardando todos os lotes e o registro de auditoria antes da resposta.
- A interface não apresenta mais o rótulo “Planeta completo” antes do salvamento. A mensagem agora informa que a preparação local terminou e que ainda existe validação/gravação no servidor.
- A prévia também mostra explicitamente a fase de validação no servidor.
- Limitação mantida e documentada: não há streaming de progresso por lote do servidor nesta versão; o indicador permanece na fase de validação/salvamento até a resposta da API. Uma barra com porcentagem exata do processamento D1 exige uma futura tarefa de geração assíncrona com estado persistente.

### Correção da nomenclatura histórica do globo

A descrição antiga da versão 0.15.0 chamava o recurso de “HYLEX MAPS 3D” e afirmava que havia malha esférica com deslocamento real de vértices. A inspeção da implementação mostra Canvas 2D + D3 `geoOrthographic`: a função `vertex` devolve coordenadas `x/y` da tela e desloca visualmente amostras no plano 2D. Não há Three.js, WebGL, geometria 3D de terreno nem câmera em perspectiva. O rótulo de tela foi corrigido para “GLOBO ORTOGRÁFICO · RELEVO PROJETADO 2D”, e o histórico README foi corrigido para não superestimar a capacidade atual.

### Contrato de dados para a engine 3D

Foi criado `docs/HYLEX-MAP-RENDERER-CONTRACT-V1.md`, documentando fontes canônicas, convenção espacial normalizada, campos do raster físico, requisitos de compatibilidade e regras para o futuro renderizador. Nenhuma coluna ou migration foi adicionada.

### Testes desta execução

Aprovados: sintaxe de backend/frontend/Worker; testes do Worker; geometria; integração física; progresso de exploração; regiões especiais; novo teste recursivo de exclusão; teste de geração do mundo em 12 perfis e teste de subdivisões. O teste de geração foi executado isoladamente e passou em aproximadamente 28 segundos.

Pendente fora do ambiente local: smoke test visual no navegador após publicação e confirmação no D1 remoto. A estrutura SQL e as regras de cascata foram exercitadas localmente com todas as migrations 0001–0028.


## Correção adicional de nomenclatura na v0.16.2

A auditoria encontrou rótulos e descrições históricas ainda chamando a projeção Canvas 2D de “Globo 3D”. O botão atual passou a se chamar “Globo ortográfico”, e os textos de progresso da geração foram ajustados para não chamar a grade de amostragem de malha geométrica. A Etapa 2 continuará responsável pela implementação da engine 3D verdadeira.


### Progresso monotônico da preparação local

A checagem automatizada de mensagens do Worker revelou que a porcentagem podia saltar para 100% e depois voltar para 96%/95%, inclusive porque estágios sem percentual local herdavam indevidamente 82%. O cálculo agora começa esses estágios em 0% relativo, e as mensagens finais usam 93%, 94% e 95%; a mensagem `done` da interface mostra 96% enquanto aguarda o servidor. O estado de validação/salvamento passa a 97%, sem afirmar conclusão antes da resposta da API. O teste do Worker agora verifica a monotonicidade e impede 100% durante a preparação local.

### Proteção transacional contra corrida de reservas

A verificação prévia de reservas ativas foi mantida para retornar uma mensagem específica, mas a exclusão e a limpeza de reservas repetem a condição `NOT EXISTS` dentro do mesmo `DB.batch`. Assim, uma reserva criada entre a consulta prévia e o batch não é removida silenciosamente nem permite excluir a árvore. A auditoria só é inserida quando a instrução de exclusão realmente remove mapas. O teste SQLite cobre a guarda dentro do batch, a limpeza de reservas próprias/expiradas e a ausência de auditoria para uma exclusão bloqueada.


## Consolidação final — v0.16.3

- O cálculo de progresso do Worker foi corrigido para que um estágio sem percentual interno inicie em 0% relativo, evitando regressões entre mensagens. As mensagens locais finais ficam abaixo de 100%; a interface só avança para validação/salvamento após a preparação local.
- A suíte do Worker passou a afirmar monotonicidade dos percentuais e ausência de 100% antes da confirmação do servidor.
- A limpeza de locks e a exclusão da árvore repetem a condição contra reservas ativas dentro do `DB.batch`. Se a condição mudar entre pré-consulta e transação, a árvore não é apagada; a auditoria só é inserida se a exclusão tiver removido linhas.
- O teste de regressão simula o bloqueio transacional, verifica que não há auditoria em tentativa bloqueada, e depois confirma cascatas e auditoria após exclusão efetiva.
- `tests/world-generation.test.cjs` passou em execução isolada, cobrindo os 12 perfis. A suíte completa de geração é pesada e deve continuar sendo executada isoladamente em ambientes com limite de memória/tempo.
- O pacote v0.16.3 não contém migration nova. A validação remota e o smoke test no navegador do usuário permanecem como verificação pós-publicação.
