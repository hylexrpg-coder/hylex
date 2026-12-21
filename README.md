# Hylex Verse RPG Manager — v0.2.1

Plataforma do Hylex Verse com dois ambientes independentes (Cena e Card), conta central de jogador, painel do Mestre, Cloudflare Worker, D1 e R2.

## Stack
- Cloudflare Workers: API e entrega controlada de imagens.
- Cloudflare D1: jogadores, personagens, fichas, bancos, inventário, conteúdo e auditoria.
- Cloudflare R2: arquivos de imagem enviados pelo site.
- Frontend estático: HTML, CSS e JavaScript sem build de frontend.

## Recursos principais já presentes
- Autenticação com senha provisória e troca obrigatória no primeiro acesso.
- Conta Mestre também é uma conta de jogador, com personagem Cena e perfil/coleção Card.
- Modos Cena e Card separados; carteiras independentes.
- Cadastro de personagem com escolha de raça e sub-raça por cards.
- Categoria inicial F-; a classe é controlada pelo Mestre.
- Perfil de Cena com imagem, privacidade por seção, inventário oculto/visível/selecionado e descoberta progressiva de informações pelo mundo.
- Perfil Card com personagem ativo, coleção, gastos, saldo, histórico de troca e regra de reembolso.
- Galeria inferior de personagens: personagem de Cena no modo Cena e cards adquiridos no modo Card.
- Inventário do Mestre por seleção de personagem, com cadastro de item dentro do inventário.
- Itens, pets e habilidades com registros próprios.
- Bancos separados e extratos por modalidade.
- Cenas, d100, crafting, bosses, missões, pets, times, eventos, Arena e biblioteca de regras.
- Interface dark fantasy/futurista com roxo/violeta como identidade, acentos temáticos, contraste e estados de interação.
- Barra lateral em três estados: aberta, minimizada com ícones flutuantes e totalmente fechada.

## R2 já existente
Bucket: `hylex`
Binding esperado no Worker: `MEDIA`

O endpoint S3 informado pelo proprietário não é a URL pública das imagens. O Worker usa o binding R2 `env.MEDIA`, sem chaves S3 no frontend e sem necessidade de tornar o bucket público.

Consulte:
- `R2-CONFIGURACAO.md`
- `wrangler-r2-binding-snippet.toml`
- `ATUALIZAR-PELO-GITHUB-E-CLOUDFLARE.md`

## Instalação / atualização
Siga `ATUALIZAR-PELO-GITHUB-E-CLOUDFLARE.md`. O guia foi escrito para fazer tudo pelo site do GitHub e pelo painel Cloudflare, sem CMD ou PowerShell.

Preserve o `wrangler.toml` que já possui o nome do Worker e o `database_id` real do D1. Acrescente nele apenas o bloco de R2 mostrado no guia.

## Regras de banco
Esta versão parte da sequência de migrations 0001 a 0008 já aplicada. A nova migration é `0009_progressive_world_knowledge.sql` e deve ser aplicada uma única vez.

## Testes locais realizados nesta entrega
- Sintaxe do Worker e do frontend verificada com `node --check`.
- Migrations 0001 a 0009 aplicadas em SQLite em sequência.
- Migration 0009 testada com exemplos de perfis privados em diferentes tempos de criação e perfil público.

A publicação real no Worker e o binding do R2 precisam ser confirmados na conta Cloudflare do proprietário.
