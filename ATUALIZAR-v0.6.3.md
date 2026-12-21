# Atualização Hylex Verse v0.6.3

## Cartografia procedural ilustrada

Esta versão melhora a visualização dos mapas vetoriais com uma camada cartográfica gerada no próprio navegador.

### O que muda
- Textura de papel cartográfico e oceano com linhas de corrente.
- Relevo estilizado com curvas topográficas, montanhas, florestas e rios.
- Os detalhes são determinísticos pela semente e ficam recortados dentro das formas geográficas geradas.
- Continentes, territórios, biomas, fronteiras, nomes e marcadores continuam sendo elementos vetoriais independentes.
- Mapas com imagem de fundo personalizada continuam usando essa imagem e a camada de informações por cima.

### Atualização
1. Faça backup da versão atual.
2. Substitua os arquivos do projeto pelos desta versão, mantendo as configurações locais de ambiente.
3. Não execute SQL: esta atualização não possui migration e não altera o D1.
4. Gere uma prévia com uma nova semente e abra um mundo já criado para conferir as duas visualizações.

### Validação local
- `node --check public/app.js`
- `node --check src/index.js`
- SVG de teste gerado e validado como XML.

A publicação no GitHub/Cloudflare e a validação em produção continuam sendo etapas do usuário.
