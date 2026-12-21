# Atualizar o Hylex Verse para v0.1.8 — somente navegador

Esta atualização parte da versão v0.1.7 ou de uma instalação que já contém as migrations 0001 a 0005. Não use CMD ou PowerShell.

## 1. Atualize o banco D1
1. Abra o painel Cloudflare.
2. Entre em **Storage & Databases → D1 SQL Database**.
3. Abra o banco usado pelo Hylex Verse e clique em **Console**.
4. Abra `migrations/0006_scene_race_metadata.sql` no GitHub.
5. Copie o conteúdo completo, cole no Console e clique em **Execute**.
6. A mensagem `No data returned` é normal para comandos `ALTER TABLE`.

Execute uma única vez. Não execute novamente se as colunas já existirem. Não execute novamente as migrations 0001 a 0005.

## 2. Atualize o GitHub
No repositório, abra cada arquivo e use o lápis **Edit** para substituir o conteúdo inteiro pelo arquivo de mesmo caminho desta versão:

- `src/index.js`
- `public/app.js`
- `public/styles.css`
- `public/index.html`

Depois, adicione `migrations/0006_scene_race_metadata.sql` dentro da pasta `migrations`.

## 3. Publique
Faça **Commit changes**. O Cloudflare Workers Builds deve iniciar automaticamente. Aguarde o build terminar com sucesso e atualize o site com `Ctrl + F5` para limpar o cache.

## 4. Teste o seletor de raças
1. Entre com um login de jogador.
2. Abra **Cena → Personagem e ficha**.
3. Se ainda não houver personagem de Cena, aparecerá o formulário para o próprio jogador criar sua ficha.
4. Confira um card central destacado e dois cards laterais menores/desfocados.
5. Navegue pelas setas, clique em um card lateral, arraste com o mouse ou deslize no celular.
6. Confira os campos Sub-raça/Linhagem, Tipo de existência e Categoria.
7. Como Mestre, abra a edição da ficha de Cena e confirme que o mesmo seletor permite ajustar esses dados.

## 5. Teste a barra lateral
- **Minimizar:** a coluna e seu fundo desaparecem; ficam apenas os botões de ícones flutuantes.
- **Fechar:** desaparecem também os ícones.
- O botão de expandir no cabeçalho reabre a barra completa.

## Importante
- Não substitua o `wrangler.toml`: ele contém o `database_id` real do seu banco D1.
- A seleção racial registra a origem e suas predisposições; não altera automaticamente atributos, habilidades ou poderes.
- A atualização foi validada localmente. O comportamento final precisa ser confirmado no Worker publicado após o commit.
