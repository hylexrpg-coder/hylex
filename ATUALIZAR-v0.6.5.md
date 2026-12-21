# Atualização Hylex Verse v0.6.5 — Correção do Hylex Maps

## Correção

Corrige o erro `poly.map is not a function` ao abrir o globo D3. O renderizador agora normaliza e valida polígonos recebidos do gerador, dos metadados e do banco antes de convertê-los para GeoJSON. Aceita o formato interno Hylex (`{x, y}`) e anéis GeoJSON. Valores malformados ou legados são descartados sem interromper a visualização.

## Banco de dados

Nenhuma migration necessária. Esta atualização não altera tabelas, colunas, permissões ou rotas.

## Aplicação

1. Substitua os arquivos do projeto pelo conteúdo deste ZIP.
2. Preserve os bindings, secrets, configurações e demais recursos do Worker.
3. Publique pelo fluxo habitual quando estiver pronto.
4. Abra Mundo e Mapas e teste o modo Globo 3D.

Não execute SQL para esta atualização.

## Validação

`node --check public/app.js` e `node --check src/index.js` passaram. Testes locais cobriram polígonos Hylex, anéis GeoJSON, Features GeoJSON, listas simples, listas aninhadas e entradas malformadas. Esses testes não substituem a validação do Worker e do D1 publicados.
