# Validação — Etapa 6 (v0.21.2)

## Inspeções estáticas
- Rota de criação de submapas aceita contorno manual apenas para o nível continente e o armazena em `generator.boundary`.
- Rota de criação de territórios valida quantidade e intervalo de vértices antes da persistência.
- Rota PATCH valida novamente o polígono, restringe a atualização ao par ID/mapa e preserva o identificador territorial.
- Edição respeita a reserva administrativa do mapa e registra auditoria.
- Interface carrega o contorno existente para edição e envia coordenadas normalizadas.
- A convenção espacial existente continua compatível com o renderizador.

## Não executado
- Não foi executada a suíte Node.
- Não houve gravação real no D1 nem teste ponta a ponta.
- Não houve validação visual do editor ou renderização no globo.
- Não foram criadas migrations.

## Desenho no mapa
- O editor usa `screenToMap`, que aplica zoom, escala de ajuste e pan atuais para converter o clique em coordenadas normalizadas.
- A geometria é aplicada ao formulário e só persiste após o envio normal do formulário.
- O modo 3D não captura cliques para desenho; o editor alterna para a visualização 2D antes de iniciar.

- Vértices existentes podem ser arrastados e o vértice selecionado pode ser removido no editor.
- Cache dos assets atualizado para v0.21.2.

- Contornos dos continentes filhos são carregados no mapa-pai, renderizados em 2D e na textura-base do globo; edição direta de um filho persiste pelo PATCH do mapa correspondente.

- Validação estática adicionada para geometria degenerada, cruzamentos de arestas e contenção de territórios em limites côncavos.
