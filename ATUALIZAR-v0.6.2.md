# Atualização Hylex Verse v0.6.2

## O que mudou
- Corrigida a geração geográfica para que regiões irmãs sejam células de uma mesma partição e não polígonos independentes sobrepostos.
- Territórios internos são gerados dentro do polígono real da região-pai, sem fallback para formas aleatórias fora dos limites.
- Escalas disponíveis: Planeta Pequeno, Planeta, Planeta Grande, Estrela Pequena, Estrela, Estrela Gigante e Sistema Solar.
- Extensão e unidade sugeridas acompanham a escala escolhida e continuam editáveis.
- A semente é criada automaticamente e pode ser trocada pelo botão “Aleatorizar”. A prévia e a geração final usam a mesma semente.

## Banco de dados
Esta atualização não exige migration e não altera mapas já cadastrados. Ela afeta somente novos mundos gerados com a versão atualizada.

## Publicação
1. Substitua os arquivos do projeto pelos desta versão no repositório GitHub.
2. Aguarde o deploy do Cloudflare Workers/Pages conforme a configuração atual do projeto.
3. Atualize a página do Hylex Verse e abra Mundo e Mapas.
4. Gere uma prévia, teste o botão “Aleatorizar” e confira as sete escalas antes de gerar o mundo definitivo.

A validação local desta entrega inclui verificação de sintaxe JavaScript e teste geométrico automatizado de interseção entre todas as regiões e territórios gerados. Isso não equivale a uma validação no D1 ou no ambiente de produção.
