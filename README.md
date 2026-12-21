# Hylex Verse RPG Manager — v0.1.6

Pacote de atualização para a instalação existente no Cloudflare Workers + D1.

## O que há nesta versão

- Alternância global **Card | Cena** no cabeçalho; a navegação lateral muda conforme a modalidade.
- Botão de perfil circular no cabeçalho fixo.
- Barra lateral organizada por seções, com três estados separados: aberta, minimizada (ícones navegáveis) e totalmente fechada.
- Ícones SVG embutidos no JavaScript; nenhuma biblioteca, fonte ou download de ícones é necessário.
- Senha provisória simples formada pelo nome-base do personagem + três dígitos aleatórios (ex.: `Gojo384`). Ela é de uso único; no primeiro login, o jogador precisa criar sua senha pessoal. Tentativas de login também têm limite por nome de usuário e IP.
- O jogador pode alterar o nome de usuário posteriormente na página de perfil.
- Extrato de movimentações separado por banco/modalidade, com data, motivo, valor, saldo após a transação e responsável.
- Botão **Copiar FP + Inventário** para copiar os dados do personagem de Cena atualmente exibido.
- Ferramentas do Mestre na ficha: ajustes rápidos de atributos/barras, cadastro de habilidades e atalho para adicionar itens ao inventário daquele personagem.

## Instalação existente

Leia `ATUALIZAR-PELO-GITHUB-E-CLOUDFLARE.md` antes de publicar. Esta atualização exige aplicar as migrations novas `0003_scene_character_abilities.sql` e `0004_auth_login_rate_limit.sql` no D1, uma vez cada.

**Não substitua `wrangler.toml`**: preserve o `database_id` e as configurações que já estão funcionando na conta Cloudflare. Não execute novamente as migrations `0001` ou `0002`.

## Ícones

Todos os ícones desta versão são SVG escritos diretamente em `public/app.js`. Não é necessário baixar ou instalar nada para os ícones.

## Verificações desta entrega

- Sintaxe de `src/index.js` e `public/app.js` verificada com `node --check`.
- Migrations SQL 0001, 0002 e 0003 executadas em banco SQLite temporário para verificar compatibilidade e consultas principais.
- Não foi realizado deploy no ambiente Cloudflare do usuário; a publicação real deve ser confirmada no painel.
