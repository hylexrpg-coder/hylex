# Hylex Verse RPG Manager — v0.1.6

## Interface e navegação
- Novo seletor global **Card | Cena** no topo; alternar modalidade troca as opções da barra lateral.
- Avatar circular de perfil no cabeçalho fixo.
- Barra lateral separada em grupos de navegação.
- Recolher mantém uma faixa de ícones clicáveis com dicas de nome; fechar oculta completamente a barra e deixa um botão para reabri-la.
- Ícones SVG inline, sem dependência externa.

## Contas e acesso
- Senha provisória agora segue o formato simples `NomeDoPersonagem` + três dígitos aleatórios, por exemplo `Gojo384`.
- A senha temporária continua sendo de uso único; primeiro login exige a criação de senha pessoal.
- O jogador pode alterar o nome de usuário em Meu Perfil.
- Incluída limitação de tentativas de login (por conta e IP) para proteger a senha provisória simples.

## Cena e economia
- Extrato bancário por modalidade, incluindo data, motivo, valor, saldo após movimentação e responsável.
- Botão para copiar ficha completa e inventário do personagem de Cena atualmente selecionado.
- Ferramentas administrativas na ficha para ajustar atributos/barras, adicionar habilidades e abrir o inventário com o personagem pré-selecionado.

## Banco de dados
- Nova migration `0003_scene_character_abilities.sql` para persistir habilidades adicionadas pelo Mestre às fichas de Cena.
- Nova migration `0004_auth_login_rate_limit.sql` para registrar tentativas recentes de login usando chaves de identificação com hash.
