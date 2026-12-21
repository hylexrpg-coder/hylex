# Atualização Hylex Verse v0.2.7 — interface

1. Faça backup do D1 e do bucket R2.
2. Substitua os arquivos do projeto pelos arquivos deste pacote no GitHub.
3. Preserve `wrangler.toml`, `database_id`, secrets e binding `MEDIA`.
4. Não execute migrations novas: esta versão não altera o schema do D1.
5. Publique pelo fluxo GitHub/Cloudflare e faça recarga completa do navegador.

## O que mudou
- Barra minimizada continua ocupando apenas a coluna lateral; os ícones ficam distribuídos verticalmente ao redor do centro da tela.
- Os botões minimizar e fechar (X) ficam juntos no topo da barra.
- O X oculta a barra; o botão do cabeçalho permite reabri-la.
- O dock antigo de personagem fixo foi removido. A galeria completa de personagens fica em Personagens e fichas e na seleção de Inventário.
- O botão Sair foi retirado da barra lateral e colocado em Configurações.
- Contraste máximo, texto ampliado e redução de movimento foram adicionados às configurações de acessibilidade. Essas três preferências são locais ao dispositivo; tema e zoom continuam salvos pela conta.
- Crafting agora separa Adicionar receita, Desbloquear receita e Executar crafting em ações recolhidas; o catálogo é o conteúdo principal.
- Bosses, missões, pets, cena/rodadas e cadastro de jogador deixam os formulários recolhidos até o Mestre solicitar.
- O quadro de missões recebeu tratamento visual inspirado em um quadro de avisos de madeira.
- O nome da instituição foi ajustado para HAREX BANK.

## Importante: crédito e mapas
O documento `ESPECIFICACAO-MAPAS-E-CREDITO.md` registra o modelo completo proposto. Crédito regional e mapas persistentes ainda não estão ativos nesta versão: precisam de rotas do Worker, validação transacional, armazenamento no R2 e novas migrations. Não seria correto exibir controles que aparentassem salvar ou aprovar empréstimos sem essa infraestrutura.


Esta atualização mantém as migrations existentes. Não execute migrations novamente se a 0013 já foi aplicada.
