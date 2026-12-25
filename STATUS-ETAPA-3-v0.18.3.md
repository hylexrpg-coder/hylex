# Status — Etapa 3: Motor Climático (v0.18.3)

**Estado: implementação remota concluída; validação integrada reservada ao encerramento do roadmap.**

## Escopo entregue
- Modelo climático planetário v2 acoplado ao gerador físico.
- Temperatura média anual e quatro rasters sazonais com inversão hemisférica.
- Umidade, precipitação, transporte de vapor e efeito orográfico simplificado.
- Campo global de ventos com direção e intensidade sobre terra e oceanos.
- Correntes oceânicas superficiais com direção, intensidade, Coriolis e influência térmica costeira.
- Camadas de clima no mapa 2D, globo D3 de fallback e textura do globo WebGL.
- Legenda contextual e cache de rasters.
- Validação e preservação dos campos climáticos no servidor e no Worker.
- Compatibilidade com payloads físicos v8 legados sem os campos exclusivos do modelo v2.

## Revisões/correções desta rodada
- Impedido o downgrade do identificador do modelo quando rasters ou metadados exclusivos do v2 estão presentes.
- Payloads com identificador climático desconhecido são rejeitados.
- Payloads legados sem os campos exclusivos do v2 permanecem aceitos sem serem promovidos artificialmente ao v2.
- Ventos passaram a ser calculados globalmente, incluindo células oceânicas, em vez de ficarem zerados sobre o oceano.
- Mantida paridade do bloco climático e do contrato de validação entre servidor e Worker.

## Infraestrutura
- Nenhuma migration D1 necessária.
- Nenhuma alteração de schema.
- Nenhum merge, deploy ou publicação realizados.
- Nenhuma execução de GitHub Actions disparada.

## Validação integrada
A execução da suíte Node, a geração/persistência real em D1 e a inspeção visual WebGL permanecem para a rodada final de validação de todas as etapas. Nenhuma dessas execuções é declarada como realizada nesta etapa.
