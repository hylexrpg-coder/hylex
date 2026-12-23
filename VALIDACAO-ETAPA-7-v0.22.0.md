# Validação — Etapa 7

## Verificações de fonte
- [x] Criação valida a geometria do território.
- [x] Coordenadas X/Y devem ser informadas em conjunto.
- [x] Coordenadas devem estar no intervalo [0,1].
- [x] Posição criada deve pertencer ao polígono territorial.
- [x] Edição valida território dentro do mesmo mapa.
- [x] Edição valida posição dentro do novo território.
- [x] Edição preserva/valida vínculo com civilização.
- [x] Auditoria registra localização e território anteriores e posteriores.
- [x] Teste de contrato incluído em `npm run test:static`.

## Não executado nesta etapa
- Execução de `npm run test:static` / Node.
- Persistência real em D1.
- Teste integrado de API e autenticação.
- Inspeção visual 2D/3D e interação no navegador.

Essas verificações ficam para a validação integrada da Etapa 10, sem solicitar execução intermediária do usuário.
