# Etapa 2 — Hylex 3D Engine (v0.17.2)

## Refinamentos desta revisão

- Relevo com deslocamento radial ligeiramente mais evidente, paleta por altitude e sombreado de vertente calculado a partir da normal da malha.
- Oceano preserva a cor original da textura e não recebe a paleta terrestre.
- Caixas delimitadoras de polígonos reduzem testes ponto-no-polígono desnecessários ao construir a esfera.
- Menor limite de pixel ratio em telas compactas para reduzir consumo de GPU.
- Falha de inicialização WebGL libera o renderer pendente e mantém o mapa 2D ativo.
- Interação manual interrompe a inércia anterior antes de iniciar novo arrasto.

## Limites conhecidos

Não foi executada inspeção visual real nesta revisão. A orientação de UV, a emenda do meridiano, o relevo em polos, fullscreen e desempenho em dispositivos Android precisam ser conferidos no navegador.
