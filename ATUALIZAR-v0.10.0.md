# Atualização Hylex Verse RPG Manager v0.10.0

## Etapa 3 — Motor Climático

Esta versão evolui a geração planetária para `HYLEX-WORLD-ENGINE-9`.

### O que mudou

- Clima dependente de latitude, altitude e influência oceânica.
- Inclinação axial Earth-like de 23,4° e quatro fases sazonais, opostas entre hemisférios.
- Amplitude sazonal compacta por célula.
- Três cinturões de circulação zonal com direção/intensidade aproximadas.
- Umidade, precipitação orográfica e sombra de chuva simplificada.
- Classificação macroclimática tropical, árida, temperada, continental, polar e alpina.
- Campos climáticos opcionais no payload físico v8, mantendo compatibilidade com mundos anteriores.

### Como atualizar

1. Faça backup da versão atual do projeto.
2. Substitua os arquivos pelo conteúdo deste ZIP, preservando configurações e segredos locais.
3. Publique o projeto pelo fluxo habitual de GitHub/Cloudflare.
4. Abra o gerador de mundos atualizado e gere uma nova prévia para obter os campos climáticos.
5. Mundos antigos continuam disponíveis; para obter os novos campos climáticos, será necessário gerar um novo mundo.

### Banco de dados

Nenhuma migração D1 necessária. Não há alteração de tabelas ou colunas.

### Limitações

O modelo é heurístico e Earth-like. Não é uma simulação meteorológica física completa. Inclinação configurável, correntes oceânicas e classificação climática detalhada serão evoluções futuras.
