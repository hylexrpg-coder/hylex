# Hylex Geographic Hierarchy v1

## Princípio

A geografia é uma estrutura persistente e independente do nível de zoom. O zoom apenas revela camadas existentes; ele não define o tamanho real de uma região.

## Hierarquia

1. Planet: registro raiz do mundo.
2. Landmass: continente ou ilha.
3. Country/Territory: país, reino ou território inicial.
4. Geographic region: região natural/cartográfica dentro do território.
5. Local area: pequena área geográfica dentro da região.

Regiões geográficas não são sinônimos de estados, províncias, distritos, cidades ou países. Podem ser reconhecidas por relevo, ecossistema, água, cultura, população, história ou outras características em etapas futuras.

## Escala física

A geração estima área a partir da geometria do polígono e da extensão declarada do mundo. O cálculo é heurístico devido à projeção latitude/longitude. O objetivo da v1 é manter uma noção de escala absoluta para que mundos maiores possam comportar mais subdivisões sem multiplicar automaticamente o tamanho dos lugares.

## Persistência

A estrutura é armazenada no `region_data_json` do mapa continental sob `geographic_hierarchy`. Não exige schema change. Cada entrada possui `id`, `name`, `level`, `parentId`, `polygon`, `center` e `estimatedAreaKm2`; regiões podem conter `localAreas`.

## Determinismo e limites

IDs e posicionamento derivam da semente. O número de regiões e áreas locais é limitado por pai para manter o payload e a execução previsíveis. A validação no servidor rejeita estruturas fora dos limites.

## Fora do escopo desta etapa

- Clima, biomas e classificação ecológica refinada.
- Distribuição de raças, povos e comunidades.
- Fronteiras administrativas estaduais/distritais.
- Renderização visual dedicada para cada nível.
- Fila durável de geração e retomada após fechamento do navegador.
