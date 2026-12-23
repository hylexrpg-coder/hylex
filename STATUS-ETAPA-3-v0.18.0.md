# Status — Etapa 3: Motor Climático (v0.18.0)

**Estado: EM ANDAMENTO — primeira implementação do núcleo climático concluída.**

## Implementado nesta entrega
- Modelo climático planetary-climate-v2 no gerador do servidor e no Web Worker.
- Quatro temperaturas sazonais por célula, além da temperatura média anual e amplitude sazonal.
- Fases sazonais opostas entre hemisférios, com inclinação axial de 23,4°.
- Rasters de direção e intensidade de correntes oceânicas aproximadas por circulação de ventos e efeito de Coriolis.
- Influência térmica das correntes sobre oceanos e áreas costeiras próximas.
- Mantidos transporte de umidade, precipitação orográfica e efeito simplificado de sombra de chuva.
- Validação do servidor para tamanho/formato dos rasters sazonais e das correntes.
- Worker com cache atualizado para v0.18.0; algoritmo salvo como HYLEX-WORLD-ENGINE-11.

## Ainda pendente nesta etapa
- Integrar visualização/controles das camadas climáticas no Hylex Maps, sem substituir as camadas existentes.
- Ampliar verificações numéricas de circulação, sazonalidade hemisférica e influência costeira.
- Executar a suíte Node completa quando houver checkout local disponível.
- Validar compatibilidade de payload e tamanho em todas as densidades por execução real.

## Compatibilidade e publicação
- Envelope físico permanece na versão 8; os campos novos são extensões opcionais para preservar leitura de mundos anteriores.
- Nenhuma migration D1.
- Nenhuma publicação, merge ou deploy.
- A revisão visual global permanece adiada para depois de todas as etapas, conforme combinado.