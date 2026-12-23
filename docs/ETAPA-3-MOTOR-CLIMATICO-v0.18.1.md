# Etapa 3 — Motor climático v2 e integração cartográfica

## Camadas disponíveis
- Temperatura média anual e temperatura sazonal: primavera, verão, outono e inverno.
- Precipitação e umidade.
- Direção/intensidade dos ventos dominantes.
- Direção/intensidade das correntes oceânicas.

## Modelo e codificação
- Insolação sazonal aproximada com inclinação axial de 23,4° e inversão das estações entre hemisférios.
- Transporte zonal simplificado de vapor, condensação orográfica e precipitação.
- Correntes superficiais aproximadas a partir dos ventos dominantes e do efeito de Coriolis, com influência térmica costeira.
- O raster de vento compacta quatro setores de direção nos dois bits superiores, intensidade em três bits e classe climática nos três bits inferiores.
- O raster sazonal armazena quatro grades consecutivas (4N bytes); os rasters de correntes armazenam N bytes cada.
- O gerador do servidor e o Worker usam o mesmo bloco de cálculo climático.

## Persistência e compatibilidade
- O servidor valida os rasters adicionais da prévia e os preserva ao sanitizar o objeto físico antes de persistir os metadados do mundo.
- Os campos climáticos novos são opcionais para manter compatibilidade com mapas físicos antigos.
- Grades de geração: compact 128×64, standard 192×96 e vast 256×128.
- Nenhuma migration D1 é necessária: os dados permanecem no payload físico JSON já persistido.

## Renderização
- O mapa 2D utiliza raster transparente no espaço cartográfico.
- O globo WebGL desenha o raster na textura overlay independente.
- O globo D3 de fallback projeta células climáticas sobre a esfera e limita a renderização ao hemisfério visível.
- Rasters Canvas são armazenados em cache por camada.
- O seletor fica desabilitado quando o mapa não declara o modelo climático v2; a legenda contextual acompanha a camada escolhida.

## Validação e limites
- Foram aprovadas 22 verificações estáticas e numéricas controladas na execução v0.18.2.
- O comando `npm run test:static` está disponível, mas ainda não foi executado em checkout Node local nesta sessão.
- A geração real, gravação e recarga D1 em compact, standard e vast ainda precisam ser executadas.
- O modelo é uma aproximação para mundos fictícios, não uma simulação meteorológica/oceanográfica de precisão.
- A revisão visual e de desempenho permanece reservada ao final de todas as etapas.
