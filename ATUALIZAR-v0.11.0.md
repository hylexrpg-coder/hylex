# Atualização Hylex Verse RPG Manager v0.11.0

## Etapa 4 — Biome Engine v1

Esta versão evolui o gerador para `HYLEX-WORLD-ENGINE-10`.

### O que mudou

- Classificação de biomas por célula, baseada em temperatura, umidade, precipitação, altitude, inclinação, relevo e sazonalidade.
- 20 classes terrestres e uma classe oceânica, armazenadas em `physical.biomeRaster`.
- Manchas ecológicas contíguas com metadados e geometria; manchas pequenas preservam contornos e grandes usam envelopes generalizados.
- Seleção de biomas macro e territoriais orientada pelo raster, em vez de depender apenas de sorteio por latitude e médias de região.
- Preservação dos presets fantásticos/místicos e dos mundos antigos.

### Como atualizar

1. Faça backup da versão atual do projeto.
2. Extraia este ZIP e atualize os arquivos do projeto, preservando segredos, variáveis e configurações locais.
3. Publique pelo fluxo habitual de GitHub/Cloudflare.
4. Gere uma nova prévia de mundo para produzir o raster e as manchas de bioma.
5. Mundos antigos continuam legíveis e não são modificados automaticamente. Para obter a nova classificação, gere um novo mundo.

### Banco de dados

Nenhuma migration D1 necessária. O raster e os metadados são armazenados no payload físico já existente (`region_data_json`).

### Limitações

A classificação é procedural/heurística. A visualização cartográfica detalhada por bioma ainda depende da integração de camada no Hylex Maps. Não houve deploy nesta entrega.
