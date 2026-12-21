# Auditoria do que foi pedido — v0.2.1

## Incluído / existente no código
- Dois modos separados: Cena e Card, com troca global.
- Mestre continua tendo a própria conta, personagem de Cena e perfil/coleção de Card.
- Criação de personagem de Cena com seleção de raça e sub-raça por cards; sub-raças com imagens representativas.
- Classificação inicial F-; classe preenchida pelo Mestre.
- Perfil de Cena com upload de foto via R2, privacidade do perfil, atributos, habilidades, pets e inventário com visibilidade.
- Inventário público pode ficar escondido, totalmente visível ou com apenas alguns itens liberados; Mestre continua vendo o inventário inteiro.
- Itens, pets e habilidades com registros descritivos; pets têm habilidades próprias.
- Perfil Card com card ativo, cards possuídos, saldo, gastos, última troca, próxima troca e histórico. O backend existente aplica 30 dias e 50% de reembolso sobre o preço registrado do card anterior quando elegível.
- Banco de Cena e Banco de Card separados, com extrato.
- Inventário do Mestre começa com cards dos personagens; abre o inventário e só então exibe o comando de adicionar item.
- Seleção inferior de personagens e troca do Card ativo pela API.
- Barra lateral minimizada com somente ícones flutuantes; fechar esconde a barra e os ícones.
- Módulos de Missões, Bosses, Crafting, Pets e Inventários existem no Worker e no frontend, com diagnóstico administrativo.
- Sistema de descoberta progressiva de dados de perfil oculto adicionado na v0.2.1.

## Configuração que o proprietário precisa fazer na Cloudflare
- Aplicar somente a migration 0009, depois de confirmar que 0001–0008 já foram aplicadas.
- Vincular o bucket existente `hylex` ao Worker pelo binding `MEDIA`.
- O `wrangler.toml` real da instalação precisa ser preservado e receber o bloco:
  `[[r2_buckets]]`, `binding = "MEDIA"`, `bucket_name = "hylex"`.

## Ainda requer validação na implantação real
- Upload/visualização real no bucket R2, pois depende do binding da conta Cloudflare.
- Teste visual responsivo do dock e da barra lateral recolhida.
- Se Missões, Bosses ou Crafting continuarem retornando erro interno, são necessários o novo log do Worker e o status/diagnóstico do módulo; não é correto afirmar que o deploy real já foi validado sem esses dados.
- As imagens iniciais de sub-raças são imagens representativas do catálogo; há linhagens que compartilham uma arte de grupo. Imagens definitivas individuais podem ser enviadas pelo Mestre depois.
- O pacote mantém SVGs internos; ainda não foi importada a biblioteca Solar Icons do Figma.

## v0.2.2 — Experiência e personalização
- Barra lateral minimizada ancorada entre margens fixas da janela, com rolagem própria para impedir que os ícones desapareçam.
- Navegação entre páginas do mesmo modo sem reconstruir a estrutura inteira; proteção contra respostas fora de ordem.
- Cache curto e deduplicação de consultas GET; operações de gravação invalidam o cache.
- Preferências individuais de tema, cor de destaque e zoom (50%–180%, padrão 100%), persistidas em D1.
- Foto e capa do perfil de conta; capa do perfil de personagem de Cena, integradas ao R2 privado.
- Diagnóstico do Worker passou a reconhecer as novas colunas/tabela e gerar SQL para estruturas pendentes de crafting/missões.
- Migration nova: `0010_preferences_profile_covers.sql`.
- Testes locais: sintaxe JavaScript, parsing CSS e execução sequencial das migrations 0001–0010 em SQLite. A implantação Cloudflare real continua dependendo de publicação e configuração do proprietário.
