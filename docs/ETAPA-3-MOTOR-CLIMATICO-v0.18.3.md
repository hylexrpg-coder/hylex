# Etapa 3 — Motor Climático do Hylex Maps

## Objetivo
Disponibilizar uma representação climática planetária coerente para mundos fictícios, derivada do mesmo heightfield e da mesma malha física usados pelo mapa.

O motor é um modelo procedural de ambientação e cartografia. Não é uma simulação meteorológica ou oceanográfica científica.

## Dados produzidos
- Temperatura média anual.
- Temperaturas sazonais: primavera, verão, outono e inverno.
- Umidade.
- Precipitação.
- Direção e intensidade dos ventos.
- Direção e intensidade das correntes oceânicas.
- Metadados identificando os modelos e a resolução da malha.

Os rasters são codificados em Base64 como grades de bytes. A grade sazonal armazena quatro planos de tamanho N, totalizando 4N bytes.

## Regras do modelo
- Inclinação axial configurada em 23,4 graus.
- Fases sazonais opostas entre hemisférios.
- Temperatura influenciada por latitude, altitude, continentalidade e influência térmica costeira.
- Transporte simplificado de vapor e precipitação com influência orográfica.
- Campo de ventos global, incluindo oceano e terra.
- Correntes superficiais com desvio de Coriolis simplificado e influência térmica costeira.

## Exibição
O usuário pode alternar entre temperatura anual, estações, precipitação, umidade, ventos e correntes oceânicas. As camadas são renderizadas no mapa 2D, na projeção D3 de fallback e na textura overlay do globo WebGL. Uma legenda acompanha a camada selecionada.

## Integridade e compatibilidade
- O servidor e o Worker compartilham o mesmo bloco de cálculo climático.
- O contrato v2 exige os rasters e metadados correspondentes.
- Um identificador ausente ou desconhecido não pode mascarar a presença de campos exclusivos do v2.
- Payloads físicos v8 legados sem campos exclusivos do v2 continuam no caminho compatível.
- Os dados sazonais e os campos de correntes são preservados durante a sanitização do payload.

## Limitações
- A circulação atmosférica e oceânica é aproximada e determinística, não uma previsão física.
- A resolução climática corresponde à resolução do raster do terreno.
- A revisão visual e os testes integrados finais são realizados ao encerrar o conjunto de etapas.
