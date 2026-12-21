# Auditoria — v0.2.3

## Interface e navegação
- Barra lateral expandida por padrão com ícones, rótulos, atalhos rápidos e comando Fechar Barra.
- Ação de menu recolhe/reabre a barra; a navegação móvel permanece deslizante.
- Cabeçalho superior com seletor Cena/Card, busca rápida de módulos, notificações (estado vazio) e avatar.
- Perfil público de personagem com hero, retrato, atributos que estejam disponíveis e inventário em painel lateral condicionado à visibilidade.
- Mantida a galeria de personagens/cards.

## Recursos conservados da v0.2.2
- Preferências individuais de tema, cor personalizada e zoom.
- Foto/capa da conta e foto/capa do personagem com upload via R2.
- Permissões, dados, módulos e APIs anteriores.

## Banco
- Não existe migration adicional na v0.2.3.
- Migration 0010 continua sendo necessária somente para quem ainda não aplicou a atualização v0.2.2.

## Limitações honestas
- A área de notificações é apenas a interface do estado vazio; não existe ainda backend para guardar/enviar notificações.
- Busca rápida nesta versão navega por páginas e módulos; não é uma pesquisa global no conteúdo do banco.
- A publicação e a operação real de R2 precisam ser verificadas na conta Cloudflare do proprietário.
