# Changelog — v0.2.1

## R2 — bucket hylex
- Atualizada a documentação para usar o bucket existente `hylex`.
- Binding esperado: `MEDIA`.
- Adicionado trecho TOML append-only para o `wrangler.toml` existente.
- Reforçado que o endpoint S3 do R2 não deve ser usado como URL de imagem nem colocado no frontend.
- Mantido o bucket privado; o Worker continua responsável por uploads e leituras autorizados.

## Perfis privados e conhecimento progressivo
- Adicionado `world_known_stage` (migration 0009).
- Etapa 1 (~30 dias): nome e raça.
- Etapa 2 (~60 dias): sub-raça, idade aproximada e aparência.
- Etapa 3 (~90 dias): fama, estilo de luta e imagem.
- Alterações de informações ocultas reiniciam o prazo de circulação em cerca de 30 dias.
- Proprietário e Mestre continuam com acesso integral à própria ficha / fichas administradas.

## Navegação e identidade visual
- Incluída uma galeria inferior de personagens persistente, ligada ao modo atual.
- Modo Cena: acesso rápido ao personagem de Cena do usuário.
- Modo Card: cards adquiridos e troca de card ativo.
- A troca pela galeria continua passando pelo endpoint de servidor, respeitando a regra de 30 dias e reembolso já existente.
- Colapsado da barra lateral corrigido: apenas ícones flutuantes, sem faixa de painel e sem ocupar uma coluna fixa.
- Aplicada uma camada global de identidade visual dark fantasy/futurista em roxo/violeta, com acentos semânticos e foco em contraste.
- Mantida a navegação por SVG embutidos, sem downloads de fontes ou pacotes de ícones externos.

## Limites conhecidos / itens a validar após o deploy
- A galeria inferior e o tema global precisam de conferência visual no Worker real, em desktop e celular.
- As imagens de sub-raças existentes são representativas e algumas linhagens compartilham arte; o Mestre pode enviar imagens próprias para o R2.
- O pacote não inclui uma importação do conjunto Solar Icons do Figma; mantém o sistema SVG embutido atual.
- As telas e APIs de Missões, Bosses e Crafting já existem, mas erros que persistirem após o deploy devem ser avaliados pelo log do Worker e pelo diagnóstico de módulos da instalação real.
- O binding R2 deve ser acrescentado ao `wrangler.toml` da instalação, preservando o `database_id` real do D1.
