# Hylex Verse — próxima etapa: mapas e crédito regional

Este documento registra o desenho funcional solicitado. Não há botões falsos nesta versão: os módulos de crédito e mapas só devem ser ativados quando o Worker e o D1 tiverem as rotas e regras transacionais correspondentes.

## Crédito do HAREX BANK

### Dados por personagem
- Pontuação calculada e detalhamento de cada fator.
- Ajuste manual de pontos pelo Mestre (incremento/decremento, inclusive valores negativos).
- Aprovação manual sim/não e limite aprovado.
- Histórico de empréstimos, pagamentos, atrasos e renegociações.
- Progressão de crédito baseada em pagamentos pontuais, tempo de relacionamento, movimentação e patrimônio depositado.

### Fatores configuráveis pelo Mestre
Cada fator deve ter uma regra global editável e um ajuste específico por personagem:
- Raça e sub-raça: peso positivo ou negativo definido pelo Mestre.
- Fama/reputação: faixa ou valor manual com impacto configurável.
- Status social: nobreza, riqueza, pobreza, reputação regional etc.
- Saldo: regra inicial proposta pelo Mestre de 1 ponto a cada 100.000 CR.
- Histórico financeiro: pagamentos no prazo, atrasos, inadimplência e empréstimos quitados.
- Ajuste manual: pontos positivos ou negativos com justificativa registrada.

A regra de saldo e os pesos raciais/social são ficcionais e configuráveis pelo Mestre, sem qualquer inferência automática sobre jogadores reais. O resultado deve exibir a decomposição dos pontos, o mínimo necessário (configurável; exemplo inicial 30) e a decisão final.

### Instituições regionais
Cada instituição tem região de atuação, perfil (popular, comercial, nobre, mercantil, privado), taxa de juros, taxa administrativa, limite máximo, exigências e disponibilidade. O jogador escolhe a instituição com que se associa. O Mestre pode administrar instituições por região e editar condições.

O saldo continua no livro-razão central do HAREX BANK; as instituições funcionam como provedores regionais de crédito/serviço. Empréstimo e pagamento precisam ser transações atômicas com extrato imutável.

## Mapas do mundo

### Formatos
- Importar imagem raster (PNG/JPG/WebP) como mapa de referência.
- Importar SVG validado e sanitizado.
- Gerar mapa vetorial SVG procedural como base editável.

### Hierarquia
Mapa mundial → continente/país → região/distrito → localidade. Cada mapa pode ter mapas-filhos e uma relação de zoom/navegação.

### Regiões
Cada região recebe nome, descrição, tipo econômico/social, riqueza, pobreza, segurança, influência, bancos disponíveis e notas do Mestre. A cor é configurável e pode destacar regiões ricas/pobres sem alterar o mapa original.

### Cenas
Uma cena pode referenciar mapa, região e coordenadas/âncora. O perfil do local deve mostrar a região e as instituições financeiras disponíveis.

### Segurança e armazenamento
SVG importado deve ser sanitizado (remover scripts, eventos, foreignObject e referências externas). Mapas enviados ficam no R2; metadados, hierarquia, regiões e marcadores ficam no D1. Não guardar SVG arbitrário diretamente em HTML nem executar conteúdo importado.

## Sequência recomendada de implementação
1. Migration e rotas transacionais do crédito, com auditoria e testes de saldo.
2. Cadastro de instituições e condições regionais.
3. Importação e gestão de mapas no R2/D1.
4. Gerador SVG e editor de regiões.
5. Ligação entre regiões, cenas, instituições e regras de crédito.
