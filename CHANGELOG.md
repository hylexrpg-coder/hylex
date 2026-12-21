# Hylex Verse RPG Manager — v0.1.5

- Substituídos glifos da barra lateral por ícones SVG inline (sem dependência externa).
- Adicionado recolhimento persistente da barra lateral em desktop e menu móvel.
- Personalizadas as barras de rolagem para ficarem finas e discretas até hover.
- Adicionado atalho superior para abrir Meu perfil.
- Expandida a página Meu perfil com papel, identificação, data, personagem Cena e Card ativo.
- Adicionadas contas de jogador com senha provisória aleatória gerada no backend.
- Primeiro login de conta provisória exige criação de nova senha.
- A senha provisória é substituída por hash novo; sessões paralelas são invalidadas.
- Adicionada migration D1 `0002_temporary_passwords.sql` com controle de troca obrigatória e uso único da senha provisória.
- Endpoint `/api/status` informa a coluna pendente antes do login.
