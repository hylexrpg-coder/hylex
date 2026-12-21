# Hylex Verse RPG Manager — v0.3.5

Plataforma Hylex Verse com modos Cena e Card independentes, contas de usuário, cargos centrais, permissões, HAREX BANK e infraestrutura Cloudflare Workers + D1 + R2.

## v0.3.4 — Gedo, Ficheiro, organizações e auditoria
- Fluxo completo de pedidos de fichas Card, fila do Ficheiro, aprovação e acesso temporário.
- Fila do Gedo com aceite e entrega; preço da ficha é definido pelo Ficheiro. A cobrança do comprador e o pagamento do Gedo acontecem somente na entrega.
- Pagamentos por tarefa configuráveis pelo Mestre. Os valores começam em zero e não presumem uma remuneração.
- Biblioteca de fichas de Cena independente, com edição, atributos estruturados, observações numeradas, tags, imagem e vínculo com vários personagens.
- Líderes e Vice-líderes gerenciam equipes dentro da modalidade/organização permitida; Cena e Card têm organizações separadas.
- Edição de cargos e permissões com histórico na Auditoria.
- Migration 0018 adiciona as estruturas novas e atualiza os diagnósticos.

## Atualização do D1
Execute `migrations/0018_gedo_scene_sheets_teams.sql` uma única vez, depois de confirmar que 0001 a 0017 já foram aplicadas. Não execute novamente depois de aplicada.

## Stack e preservação
- Cloudflare Workers: API e autenticação.
- Cloudflare D1: contas, fichas, pedidos, equipes, carteiras e auditoria.
- Cloudflare R2: mídia privada via binding `MEDIA`.
- Preserve o `wrangler.toml` real, o `database_id`, secrets e binding `MEDIA` da sua conta. Não substitua por snippets genéricos.

## Importante sobre remuneração
Os pagamentos por tarefa são configuráveis em **Cargos e permissões → Recompensas de produção**. Gedo só recebe ao concluir uma entrega; Ficheiro recebe ao publicar uma ficha. Os valores iniciais são zero até o Mestre definir os pagamentos.
