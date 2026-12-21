# Atualização Hylex Verse v0.6.4 — Hylex Maps

## O que mudou

Esta versão substitui a prévia SVG estática dos mundos gerados por um visualizador cartográfico Canvas com níveis de detalhe progressivos e um modo de globo interativo.

### Como navegar

- Arraste o mapa para deslocar a visualização.
- Use a roda do mouse ou o gesto de pinça para aproximar e afastar.
- Dê duplo clique para aproximar.
- Use os controles `+`, `−` e enquadrar para ajustar a visão.
- Pressione **Tela cheia** para ocupar a tela; pressione `Esc` ou use o botão novamente para sair.
- Clique em **Globo 3D** para abrir a projeção ortográfica D3; arraste para girar e use a roda/pinça para aproximar.

### Geração progressiva

O mapa começa com uma camada de terreno leve. Ao mudar o nível de zoom, o navegador gera uma resolução maior em cinco níveis, em pequenos lotes para evitar bloquear a interface. Rios, lagos, montanhas, florestas, biomas, fronteiras e nomes são apresentados conforme a escala de visualização. Assentamentos e demais marcadores são lidos dos registros existentes do Hylex World.

A primeira geração de cada nível de resolução pode levar alguns segundos, dependendo do dispositivo. O resultado é determinístico para a mesma semente e fica em cache durante a sessão da página.

### Dependência do globo

O módulo 2D funciona sem dependências externas novas. O modo Globo 3D carrega D3 7.9.2 sob demanda pelo CDN jsDelivr; é necessária conexão com a internet para abrir esse modo pela primeira vez. D3 Geo transforma geometrias geográficas em caminhos de Canvas e fornece a projeção ortográfica usada na esfera.

## Banco de dados

**Nenhuma migration necessária.** Esta versão não altera tabelas, colunas, permissões ou rotas da API. O renderizador reutiliza os dados que a API Hylex World já disponibiliza ao usuário autenticado.

## Aplicação

1. Substitua os arquivos do projeto pelo conteúdo deste ZIP.
2. Mantenha os bindings, secrets, rotas e configurações existentes do Worker.
3. Publique pelo fluxo habitual do projeto quando estiver pronto.
4. Abra Mundo e Mapas, selecione um mundo gerado e teste os gestos e o modo Globo 3D.

Não execute SQL para esta atualização. A validação local de sintaxe/arquivos não substitui o teste no Worker e no D1 publicados.
