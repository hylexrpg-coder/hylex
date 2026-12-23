# Atualização — Hylex Verse RPG Manager v0.18.0

## Etapa 3 — Motor Climático v2 (parcial)

Esta revisão evolui o modelo climático de HYLEX-WORLD-ENGINE-10 para HYLEX-WORLD-ENGINE-11.

### Novos dados físicos
- Quatro temperaturas sazonais por célula, na mesma resolução da malha planetária.
- Estações em oposição entre hemisférios e inclinação axial de 23,4°.
- Direção e intensidade das correntes oceânicas.
- Influência térmica aproximada das correntes no oceano e nas zonas costeiras.
- Umidade, chuva orográfica e sombra de chuva mantidas no cálculo.

### Banco de dados
Nenhuma migration D1. O envelope físico continua na versão 8 e os novos campos são extensões opcionais, mantendo a leitura de mundos antigos.

### Importante
Esta versão é intermediária da Etapa 3. Não publicar nem fazer deploy ainda. A integração das camadas climáticas na interface e as verificações integradas ainda estão pendentes. A publicação continua reservada para depois de todas as etapas.